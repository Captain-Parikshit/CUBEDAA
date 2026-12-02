#ifndef BFS_SOLVER
#define BFS_SOLVER

#include <queue>
#include <unordered_map>
#include <vector>
#include <algorithm>
#include <chrono>
#include "../Utils/GenericRubiksHash.hpp"
#include "../Models/Rubikscube.hpp"
#include "SolverCommon.hpp"

using namespace std;

template <class T>
class Bfs {
private:
    T cube;
    queue<T> q;
    unordered_map<T, Rubikscube::Move, GenericHash> visited;

public:
    Bfs(T cube) {
        this->cube = cube;
    }

    void solve() {
        if (this->cube.isSolved()) {
            cout << "Cube is already solved!\n";
            return;
        }

        q.push(this->cube);
        visited[this->cube] = Rubikscube::Move::stop;

        while (!q.empty()) {
            T node = q.front();
            q.pop();

            bool flag = false;
            for (int i = 0; i < 18; ++i) {
                node.performMove(static_cast<Rubikscube::Move>(i));
                
                if (visited.find(node) == visited.end()) {
                    visited[node] = static_cast<Rubikscube::Move>(i);
                    
                    if (node.isSolved()) {
                        flag = true;
                        break;
                    }
                    q.push(node);
                }
                node.invertMove(static_cast<Rubikscube::Move>(i));
            }
            if (flag) {
                break;
            }
        }

        printMove();
        visited.clear();
    }

    void printMove() {
        vector<Rubikscube::Move> moves;
        T tempCube; 

        while (visited[tempCube] != Rubikscube::Move::stop) {
            moves.push_back(visited[tempCube]);
            tempCube.invertMove(visited[tempCube]);
        }

        reverse(moves.begin(), moves.end());
        
        tempCube.print(); 
        for (auto &move : moves) {
            tempCube.performMove(move);
            tempCube.print();
        }
    }

    SolverResult solveWithMetrics(const SolverLimits& limits) {
        SolverResult result;
        result.algorithm = "BFS";
        result.memoryMeasured = true;

        auto tStart = std::chrono::high_resolution_clock::now();
        uint64_t baseRss = getProcessMemoryBytes();

        if (this->cube.isSolved()) {
            result.solved = true;
            result.validated = true;
            result.nodesVisited = 1;
            result.nodesExpanded = 0;
            return result;
        }

        while (!q.empty()) q.pop();
        visited.clear();

        queue<int> depthQ;
        q.push(this->cube);
        depthQ.push(0);
        visited[this->cube] = Rubikscube::Move::stop;

        uint64_t nodesVisited = 1;
        uint64_t nodesExpanded = 0;
        uint64_t peakSearchBytes = 0;
        int maxDepthSeen = 0;
        bool found = false;

        auto updateMem = [&]() {
            uint64_t rssNow = getProcessMemoryBytes();
            uint64_t rssDelta = (rssNow > baseRss) ? (rssNow - baseRss) : 0;
            uint64_t estStruct = static_cast<uint64_t>(visited.size()) * (sizeof(T) + 48ULL)
                               + static_cast<uint64_t>(q.size()) * sizeof(T);
            uint64_t currMem = max(rssDelta, estStruct);
            if (currMem > peakSearchBytes) peakSearchBytes = currMem;
        };

        while (!q.empty()) {
            T node = q.front();
            int depth = depthQ.front();
            q.pop();
            depthQ.pop();

            if (depth > maxDepthSeen) maxDepthSeen = depth;
            if (depth >= limits.maxDepth) {
                continue;
            }

            nodesExpanded++;

            if ((nodesExpanded & 1023ULL) == 0ULL) {
                updateMem();
                double elapsedMs = std::chrono::duration<double, std::milli>(
                    std::chrono::high_resolution_clock::now() - tStart).count();
                if (nodesExpanded >= limits.maxNodes) {
                    result.limitReached = true;
                    result.limitReason = "Max node expansions reached (" + to_string(limits.maxNodes) + ")";
                    break;
                }
                if (elapsedMs >= limits.timeoutMs) {
                    result.limitReached = true;
                    result.limitReason = "Timeout reached (" + to_string((long long)limits.timeoutMs) + " ms)";
                    break;
                }
                if (peakSearchBytes >= limits.maxMemoryMB * 1024ULL * 1024ULL) {
                    result.limitReached = true;
                    result.limitReason = "Search memory limit reached (" + to_string(limits.maxMemoryMB) + " MB)";
                    break;
                }
            }

            bool stopSearch = false;
            for (int i = 0; i < 18; ++i) {
                node.performMove(static_cast<Rubikscube::Move>(i));
                if (visited.find(node) == visited.end()) {
                    visited[node] = static_cast<Rubikscube::Move>(i);
                    nodesVisited++;
                    if (node.isSolved()) {
                        found = true;
                        stopSearch = true;
                        break;
                    }
                    if (depth + 1 < limits.maxDepth) {
                        q.push(node);
                        depthQ.push(depth + 1);
                    }
                }
                node.invertMove(static_cast<Rubikscube::Move>(i));
            }
            if (stopSearch) break;
        }

        updateMem();
        auto tEnd = std::chrono::high_resolution_clock::now();
        result.executionTimeMs = std::chrono::duration<double, std::milli>(tEnd - tStart).count();
        result.nodesVisited = nodesVisited;
        result.nodesExpanded = nodesExpanded;
        result.peakMemoryBytes = peakSearchBytes;

        if (found) {
            vector<Rubikscube::Move> moves;
            T tempCube;
            int guard = 0;
            while (visited.find(tempCube) != visited.end() &&
                   visited[tempCube] != Rubikscube::Move::stop && guard < 100) {
                Rubikscube::Move m = visited[tempCube];
                moves.push_back(m);
                tempCube.invertMove(m);
                guard++;
            }
            reverse(moves.begin(), moves.end());
            result.moveIds = moves;
            result.moves = movesToStrings(moves);
            result.solutionLength = static_cast<int>(moves.size());
            result.validated = validateSolutionMoves(this->cube, moves);
            result.solved = result.validated;
            if (!result.validated) {
                result.errorMessage = "BFS solution failed validation.";
            }
        } else if (!result.limitReached) {
            result.limitReached = true;
            result.limitReason = "Max depth limit reached (" + to_string(limits.maxDepth) + ")";
        }

        result.stats.push_back({"maxDepthExplored", to_string(maxDepthSeen)});
        result.stats.push_back({"visitedStates", to_string(visited.size())});

        while (!q.empty()) q.pop();
        visited.clear();
        return result;
    }
};

#endif