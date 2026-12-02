// Include Windows API before legacy model headers import namespace std.
#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <psapi.h>
#endif

#include <iostream>
#include <sstream>
#include <string>
#include <vector>
#include <chrono>
#include <cstdio>
#include <random>

#include "Models/BitBoardModel.cpp"
#include "Solvers/SolverCommon.hpp"
#include "Solvers/AStar.hpp"
#include "Solvers/IDAStar.hpp"
#include "Solvers/Kociemba.hpp"
#include "Solvers/Bfs.hpp"
#include "Solvers/Dfs.hpp"
#include "PatternDatabase/CornerDatabase/CreateCornerDatabase.cpp"
#include "PatternDatabase/EdgeDatabase/CreateEdgeDatabase.cpp"

using namespace std;

static string jsonEscape(const string& s) {
    string out;
    out.reserve(s.size() + 8);
    for (size_t i = 0; i < s.size(); ++i) {
        char c = s[i];
        if (c == '"') out += "\\\"";
        else if (c == '\\') out += "\\\\";
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else out.push_back(c);
    }
    return out;
}

static void printStringArray(const vector<string>& arr) {
    printf("[");
    for (size_t i = 0; i < arr.size(); ++i) {
        if (i > 0) printf(",");
        printf("\"%s\"", jsonEscape(arr[i]).c_str());
    }
    printf("]");
}

static void printResultJson(const string& id, const SolverResult& res, const string& finalState) {
    printf("{\"id\":\"%s\",\"ok\":true,\"algorithm\":\"%s\",\"solved\":%s,\"limitReached\":%s,\"limitReason\":\"%s\",\"errorMessage\":\"%s\",\"moves\":",
           jsonEscape(id).c_str(),
           jsonEscape(res.algorithm).c_str(),
           res.solved ? "true" : "false",
           res.limitReached ? "true" : "false",
           jsonEscape(res.limitReason).c_str(),
           jsonEscape(res.errorMessage).c_str());
    printStringArray(res.moves);
    printf(",\"solutionLength\":%d,\"executionTimeMs\":%.3f,\"nodesVisited\":%llu,\"nodesExpanded\":%llu,\"peakMemoryBytes\":%llu,\"memoryMeasured\":%s,\"validated\":%s,\"finalState\":\"%s\",\"stats\":{",
           res.solutionLength,
           res.executionTimeMs,
           (unsigned long long)res.nodesVisited,
           (unsigned long long)res.nodesExpanded,
           (unsigned long long)res.peakMemoryBytes,
           res.memoryMeasured ? "true" : "false",
           res.validated ? "true" : "false",
           jsonEscape(finalState).c_str());
    for (size_t i = 0; i < res.stats.size(); ++i) {
        if (i > 0) printf(",");
        printf("\"%s\":\"%s\"", jsonEscape(res.stats[i].first).c_str(), jsonEscape(res.stats[i].second).c_str());
    }
    printf("},\"thresholdHistory\":[");
    for (size_t i = 0; i < res.thresholdHistory.size(); ++i) {
        if (i > 0) printf(",");
        printf("{\"threshold\":%d,\"nodesExpanded\":%llu,\"nodesVisited\":%llu,\"elapsedMs\":%.3f}",
               res.thresholdHistory[i].threshold,
               (unsigned long long)res.thresholdHistory[i].nodesExpanded,
               (unsigned long long)res.thresholdHistory[i].nodesVisited,
               res.thresholdHistory[i].elapsedMs);
    }
    printf("]}\n");
    fflush(stdout);
}

static void printErrorJson(const string& id, const string& message) {
    printf("{\"id\":\"%s\",\"ok\":false,\"error\":\"%s\"}\n",
           jsonEscape(id).c_str(),
           jsonEscape(message).c_str());
    fflush(stdout);
}

int main(int argc, char* argv[]) {
    // Redirect std::cout to std::cerr so legacy solver/PDB console logs never corrupt JSON stdout IPC.
    streambuf* origCout = cout.rdbuf(cerr.rdbuf());
    (void)origCout;

    string dbDir = "PatternDatabase/Database";
    if (argc > 1 && string(argv[1]).size() > 0) {
        dbDir = argv[1];
    }

    auto t0 = chrono::high_resolution_clock::now();
    CornerDB cornerDB(dbDir + "/corner.pdb");
    cornerDB.createDatabase();
    EdgeDB edgeDB1(dbDir + "/edge1.pdb");
    edgeDB1.createDatabase(0);
    EdgeDB edgeDB2(dbDir + "/edge2.pdb");
    edgeDB2.createDatabase(6);
    KociembaSolver kociemba;
    kociemba.init(dbDir + "/kociemba_tables.bin");
    auto t1 = chrono::high_resolution_clock::now();
    double pdbLoadMs = chrono::duration<double, milli>(t1 - t0).count();

    cerr << "CUBEMIND C++ engine ready. PDBs + Kociemba tables loaded in " << pdbLoadMs << " ms.\n";

    string line;
    while (getline(cin, line)) {
        if (line.empty()) continue;
        istringstream iss(line);
        string id, cmd;
        if (!(iss >> id >> cmd)) continue;

        if (cmd == "PING") {
            printf("{\"id\":\"%s\",\"ok\":true,\"status\":\"ready\",\"pdbLoadMs\":%.2f,\"kociembaReady\":%s,\"kociembaInitMs\":%.2f,\"rssBytes\":%llu}\n",
                   jsonEscape(id).c_str(), pdbLoadMs,
                   kociemba.isReady() ? "true" : "false",
                   kociemba.getInitTimeMs(),
                   (unsigned long long)getProcessMemoryBytes());
            fflush(stdout);
        } else if (cmd == "VALIDATE") {
            string state;
            iss >> state;
            BitBoardModel cube;
            string err;
            bool ok = cube.fromStateString(state, err) && cube.validateCubeState(err);
            printf("{\"id\":\"%s\",\"ok\":true,\"valid\":%s,\"solved\":%s,\"error\":\"%s\"}\n",
                   jsonEscape(id).c_str(),
                   ok ? "true" : "false",
                   (ok && cube.isSolved()) ? "true" : "false",
                   jsonEscape(err).c_str());
            fflush(stdout);
        } else if (cmd == "APPLY") {
            string state;
            int count = 0;
            if (!(iss >> state >> count)) {
                printErrorJson(id, "Invalid APPLY arguments");
                continue;
            }
            BitBoardModel cube;
            string err;
            if (!cube.fromStateString(state, err)) {
                printErrorJson(id, err);
                continue;
            }
            bool badMove = false;
            for (int i = 0; i < count; ++i) {
                string tok;
                if (!(iss >> tok)) { badMove = true; break; }
                Rubikscube::Move m;
                if (!Rubikscube::parseMove(tok, m)) { badMove = true; break; }
                cube.performMove(m);
            }
            if (badMove) {
                printErrorJson(id, "Invalid move token in APPLY");
                continue;
            }
            printf("{\"id\":\"%s\",\"ok\":true,\"state\":\"%s\",\"solved\":%s}\n",
                   jsonEscape(id).c_str(),
                   cube.toStateString().c_str(),
                   cube.isSolved() ? "true" : "false");
            fflush(stdout);
        } else if (cmd == "SCRAMBLE") {
            int len = 10;
            if (!(iss >> len)) len = 10;
            if (len < 1) len = 1;
            if (len > 50) len = 50;
            BitBoardModel cube;
            mt19937 rng((unsigned int)chrono::steady_clock::now().time_since_epoch().count());
            int prevFace = -1;
            vector<string> moves;
            while ((int)moves.size() < len) {
                int r = rng() % 18;
                int face = r / 3;
                if (face != prevFace) {
                    cube.performMove(static_cast<Rubikscube::Move>(r));
                    moves.push_back(cube.getMove(r));
                    prevFace = face;
                }
            }
            printf("{\"id\":\"%s\",\"ok\":true,\"state\":\"%s\",\"moves\":",
                   jsonEscape(id).c_str(), cube.toStateString().c_str());
            printStringArray(moves);
            printf("}\n");
            fflush(stdout);
        } else if (cmd == "SOLVE") {
            string algo, state;
            int maxDepth = 20;
            uint64_t maxNodes = 1000000;
            uint64_t maxMemoryMB = 512;
            double timeoutMs = 15000.0;
            if (!(iss >> algo >> state)) {
                printErrorJson(id, "Invalid SOLVE arguments");
                continue;
            }
            iss >> maxDepth >> maxNodes >> maxMemoryMB >> timeoutMs;

            BitBoardModel cube;
            string err;
            if (!cube.fromStateString(state, err) || !cube.validateCubeState(err)) {
                SolverResult invalidRes;
                invalidRes.algorithm = algo;
                invalidRes.solved = false;
                invalidRes.errorMessage = err;
                printResultJson(id, invalidRes, state);
                continue;
            }

            SolverLimits limits;
            limits.maxDepth = maxDepth;
            limits.maxNodes = maxNodes;
            limits.maxMemoryMB = maxMemoryMB;
            limits.timeoutMs = timeoutMs;

            SolverResult res;
            if (algo == "ASTAR") {
                AStar<BitBoardModel> solver(cube, cornerDB, edgeDB1, edgeDB2);
                res = solver.solveWithMetrics(limits);
            } else if (algo == "IDASTAR") {
                IDAStar<BitBoardModel> solver(cube, cornerDB, edgeDB1, edgeDB2, false);
                res = solver.solveWithMetrics(limits);
            } else if (algo == "KOCIEMBA") {
                res = kociemba.solveWithMetrics(cube, limits);
            } else if (algo == "BFS") {
                Bfs<BitBoardModel> solver(cube);
                res = solver.solveWithMetrics(limits);
            } else if (algo == "DFS") {
                Dfs<BitBoardModel> solver(cube);
                res = solver.solveWithMetrics(limits);
            } else {
                printErrorJson(id, "Unknown or not-yet-implemented algorithm: " + algo);
                continue;
            }

            BitBoardModel finalCube = cube;
            if (res.solved) {
                for (size_t i = 0; i < res.moveIds.size(); ++i) {
                    finalCube.performMove(res.moveIds[i]);
                }
            }
            printResultJson(id, res, finalCube.toStateString());
        } else {
            printErrorJson(id, "Unknown or unimplemented command: " + cmd);
        }
    }
    return 0;
}
