#ifndef DFS_SOLVER
#define DFS_SOLVER

#include <unordered_map>
#include <vector>
#include <algorithm>
#include <chrono>
#include "../Utils/GenericRubiksHash.hpp"
#include "../Models/Rubikscube.hpp"
#include "SolverCommon.hpp"
using namespace std;

template <class T>
class Dfs {
public:
    T cube;
    unordered_map<T, Rubikscube::Move, GenericHash> visited;
    Dfs(T cube) {
        this->cube = cube;
    }

    bool dfs(T &cube, int depth , int limit){

        if(cube.isSolved()){
            return true;
        }

        if(depth >= limit){
            return false;
        }

        bool res = false;
        for(int i = 0; i < 18; ++i){
            cube.performMove(static_cast<Rubikscube::Move>(i));

            if(visited.find(cube) == visited.end()){
                visited[cube] = static_cast<Rubikscube::Move>(i);
                res = res | dfs(cube,depth+1,limit);
                if(res){
                    cube.invertMove(static_cast<Rubikscube::Move>(i));
                    return res;
                }
                visited.erase(cube);
            }
            cube.invertMove(static_cast<Rubikscube::Move>(i));
        }
        
        return res;
    }

    void solve(int depth) {
        if (this->cube.isSolved()) {
            cout << "Cube is already solved!\n";
            return;
        }

        visited[this->cube] = Rubikscube::Move::stop;
        
        if(dfs(cube , 0 , depth)==true){
            printMove();
        } else {
            cout << "Provided depth is not sufficient\n";
        }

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

    bool dfsInstrumented(
        T& curr,
        int depth,
        int limitDepth,
        int prevMove,
        uint64_t& nodesVisited,
        uint64_t& nodesExpanded,
        int& maxDepthReached,
        const SolverLimits& limits,
        const std::chrono::high_resolution_clock::time_point& tStart,
        bool& limitHit,
        string& limitReason,
        vector<Rubikscube::Move>& path
    ) {
        if (depth > maxDepthReached) maxDepthReached = depth;

        if (curr.isSolved()) {
            return true;
        }
        if (depth >= limitDepth) {
            return false;
        }

        nodesExpanded++;
        if ((nodesExpanded & 2047ULL) == 0ULL) {
            double elapsedMs = std::chrono::duration<double, std::milli>(
                std::chrono::high_resolution_clock::now() - tStart).count();
            if (nodesExpanded >= limits.maxNodes) {
                limitHit = true;
                limitReason = "Max node expansions reached (" + to_string(limits.maxNodes) + ")";
                return false;
            }
            if (elapsedMs >= limits.timeoutMs) {
                limitHit = true;
                limitReason = "Timeout reached (" + to_string((long long)limits.timeoutMs) + " ms)";
                return false;
            }
        }

        for (int i = 0; i < 18; ++i) {
            if (isRedundantMove(prevMove, i)) continue;
            curr.performMove(static_cast<Rubikscube::Move>(i));
            if (visited.find(curr) == visited.end()) {
                visited[curr] = static_cast<Rubikscube::Move>(i);
                nodesVisited++;
                path.push_back(static_cast<Rubikscube::Move>(i));

                if (dfsInstrumented(curr, depth + 1, limitDepth, i, nodesVisited, nodesExpanded,
                                    maxDepthReached, limits, tStart, limitHit, limitReason, path)) {
                    curr.invertMove(static_cast<Rubikscube::Move>(i));
                    return true;
                }

                path.pop_back();
                visited.erase(curr);
                if (limitHit) {
                    curr.invertMove(static_cast<Rubikscube::Move>(i));
                    return false;
                }
            }
            curr.invertMove(static_cast<Rubikscube::Move>(i));
        }
        return false;
    }

    SolverResult solveWithMetrics(const SolverLimits& limits) {
        SolverResult result;
        result.algorithm = "DFS";
        result.memoryMeasured = true;

        auto tStart = std::chrono::high_resolution_clock::now();

        if (this->cube.isSolved()) {
            result.solved = true;
            result.validated = true;
            result.nodesVisited = 1;
            result.nodesExpanded = 0;
            return result;
        }

        visited.clear();
        T workCube = this->cube;
        visited[workCube] = Rubikscube::Move::stop;

        uint64_t nodesVisited = 1;
        uint64_t nodesExpanded = 0;
        int maxDepthReached = 0;
        bool limitHit = false;
        string limitReason;
        vector<Rubikscube::Move> path;

        bool found = dfsInstrumented(
            workCube, 0, limits.maxDepth, -1,
            nodesVisited, nodesExpanded, maxDepthReached,
            limits, tStart, limitHit, limitReason, path
        );

        auto tEnd = std::chrono::high_resolution_clock::now();
        result.executionTimeMs = std::chrono::duration<double, std::milli>(tEnd - tStart).count();
        result.nodesVisited = nodesVisited;
        result.nodesExpanded = nodesExpanded;
        // Stack + active path visited map size
        result.peakMemoryBytes = static_cast<uint64_t>(limits.maxDepth + 1) * (sizeof(T) + 64ULL);

        if (found) {
            result.moveIds = path;
            result.moves = movesToStrings(path);
            result.solutionLength = static_cast<int>(path.size());
            result.validated = validateSolutionMoves(this->cube, path);
            result.solved = result.validated;
            if (!result.validated) {
                result.errorMessage = "DFS solution failed validation.";
            }
        } else {
            result.limitReached = true;
            result.limitReason = limitHit ? limitReason
                : ("Max depth limit reached (" + to_string(limits.maxDepth) + ")");
        }

        result.stats.push_back({"depthLimit", to_string(limits.maxDepth)});
        result.stats.push_back({"maxDepthReached", to_string(maxDepthReached)});
        visited.clear();
        return result;
    }
};

#endif
