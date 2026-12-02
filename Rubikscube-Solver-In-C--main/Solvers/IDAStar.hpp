#ifndef IDASTAR_HPP
#define IDASTAR_HPP

#include <vector>
#include <limits>
#include <algorithm>
#include <chrono>
#include "../Models/Rubikscube.hpp"
#include "../PatternDatabase/CornerDatabase/CreateCornerDatabase.cpp"
#include "../PatternDatabase/EdgeDatabase/CreateEdgeDatabase.cpp"
#include "SolverCommon.hpp"

template <class T>
class IDAStar {
private:
    T cube;
    CornerDB& cornerDB;
    EdgeDB& edgeDB1;
    EdgeDB& edgeDB2;
    CornerEncoder<T> cornerEncoder;
    EdgeEncoder<T> edgeEncoder1;
    EdgeEncoder<T> edgeEncoder2;
    bool useEdgePDBs;

    static const int INF_COST = 1000000000;

    int getCornerRankFast(const T& state) const {
        static const int fact[8] = {1, 1, 2, 6, 24, 120, 720, 5040};
        static const int cornerMasks[8] = {7, 13, 38, 44, 25, 19, 56, 50};
        int perm[8];
        int oriRank = 0;
        for (int i = 0; i < 8; ++i) {
            int mask = 0;
            int cols[3];
            for (int j = 0; j < 3; ++j) {
                const int* coords = Rubikscube::cornerMap[i][j];
                int num = Rubikscube::getNumber(state.getColor(coords[0], coords[1], coords[2]));
                mask |= (1 << num);
                cols[j] = num;
            }
            int cornerNum = 0;
            for (int j = 0; j < 8; ++j) {
                if (cornerMasks[j] == mask) {
                    cornerNum = j;
                    break;
                }
            }
            perm[i] = cornerNum;
            if (i < 7) {
                int ori = 0;
                for (int j = 0; j < 3; ++j) {
                    if (Rubikscube::cornerOrientations[cornerNum][j][0] == cols[0] &&
                        Rubikscube::cornerOrientations[cornerNum][j][1] == cols[1] &&
                        Rubikscube::cornerOrientations[cornerNum][j][2] == cols[2]) {
                        ori = j;
                        break;
                    }
                }
                oriRank = oriRank * 3 + ori;
            }
        }
        int permRank = 0;
        for (int i = 0; i < 8; ++i) {
            int less = 0;
            for (int j = i + 1; j < 8; ++j) {
                if (perm[j] < perm[i]) ++less;
            }
            permRank += less * fact[7 - i];
        }
        return permRank * 2187 + oriRank;
    }

    int getHeuristic(T& state) {
        int h = cornerDB.getDistance(getCornerRankFast(state));
        if (useEdgePDBs) {
            int e1 = edgeDB1.getDistance(edgeEncoder1.getRank(state));
            int e2 = edgeDB2.getDistance(edgeEncoder2.getRank(state));
            h = std::max(h, std::max(e1, e2));
        }
        return h;
    }

    int search(
        T& state,
        int g,
        int threshold,
        int prevMove,
        std::vector<Rubikscube::Move>& path,
        uint64_t& iterExpanded,
        uint64_t& iterVisited,
        uint64_t& totalExpanded,
        uint64_t& totalVisited,
        const SolverLimits& limits,
        const std::chrono::high_resolution_clock::time_point& tStart,
        bool& limitHit,
        std::string& limitReason
    ) {
        int h = getHeuristic(state);
        int f = g + h;
        if (f > threshold) {
            return f;
        }
        if (state.isSolved()) {
            return -1; // Found
        }
        if (g >= limits.maxDepth) {
            return INF_COST;
        }

        iterExpanded++;
        totalExpanded++;

        if ((totalExpanded & 4095ULL) == 0ULL) {
            double elapsedMs = std::chrono::duration<double, std::milli>(
                std::chrono::high_resolution_clock::now() - tStart).count();
            if (totalExpanded >= limits.maxNodes) {
                limitHit = true;
                limitReason = "Max node expansions reached (" + std::to_string(limits.maxNodes) + ")";
                return INF_COST;
            }
            if (elapsedMs >= limits.timeoutMs) {
                limitHit = true;
                limitReason = "Timeout reached (" + std::to_string(static_cast<long long>(limits.timeoutMs)) + " ms)";
                return INF_COST;
            }
        }

        int minNext = INF_COST;
        for (int i = 0; i < 18; ++i) {
            if (isRedundantMove(prevMove, i)) continue;

            Rubikscube::Move mv = static_cast<Rubikscube::Move>(i);
            state.performMove(mv);
            iterVisited++;
            totalVisited++;
            path.push_back(mv);

            int res = search(
                state, g + 1, threshold, i, path,
                iterExpanded, iterVisited, totalExpanded, totalVisited,
                limits, tStart, limitHit, limitReason
            );

            if (res == -1) {
                state.invertMove(mv);
                return -1;
            }
            if (limitHit) {
                path.pop_back();
                state.invertMove(mv);
                return INF_COST;
            }
            if (res < minNext) {
                minNext = res;
            }

            path.pop_back();
            state.invertMove(mv);
        }
        return minNext;
    }

public:
    IDAStar(T cube, CornerDB& cornerDB, EdgeDB& db1, EdgeDB& db2, bool useEdgePDBs = false)
        : cube(cube),
          cornerDB(cornerDB),
          edgeDB1(db1),
          edgeDB2(db2),
          edgeEncoder1(0),
          edgeEncoder2(6),
          useEdgePDBs(useEdgePDBs) {}

    SolverResult solveWithMetrics(const SolverLimits& limits) {
        SolverResult result;
        result.algorithm = "IDASTAR";
        result.memoryMeasured = true;

        auto tStart = std::chrono::high_resolution_clock::now();

        if (this->cube.isSolved()) {
            result.solved = true;
            result.validated = true;
            result.nodesVisited = 1;
            result.nodesExpanded = 0;
            result.peakMemoryBytes = sizeof(T);
            result.stats.push_back({"heuristicSource", "CornerDB (admissible)"});
            result.stats.push_back({"iterations", "0"});
            return result;
        }

        T workCube = this->cube;
        int threshold = getHeuristic(workCube);
        int initialThreshold = threshold;
        uint64_t totalVisited = 1;
        uint64_t totalExpanded = 0;
        std::vector<Rubikscube::Move> path;
        bool limitHit = false;
        std::string limitReason;
        bool found = false;

        while (threshold <= limits.maxDepth) {
            uint64_t iterExpanded = 0;
            uint64_t iterVisited = 0;
            path.clear();

            int nextThreshold = search(
                workCube, 0, threshold, -1, path,
                iterExpanded, iterVisited, totalExpanded, totalVisited,
                limits, tStart, limitHit, limitReason
            );

            double elapsedNow = std::chrono::duration<double, std::milli>(
                std::chrono::high_resolution_clock::now() - tStart).count();

            ThresholdStep step;
            step.threshold = threshold;
            step.nodesExpanded = iterExpanded;
            step.nodesVisited = iterVisited;
            step.elapsedMs = elapsedNow;
            result.thresholdHistory.push_back(step);

            if (nextThreshold == -1) {
                found = true;
                break;
            }
            if (limitHit) {
                break;
            }
            if (nextThreshold >= INF_COST || nextThreshold > limits.maxDepth) {
                limitHit = true;
                limitReason = "Max depth limit reached (" + std::to_string(limits.maxDepth) + ")";
                break;
            }
            threshold = nextThreshold;
        }

        if (!found && !limitHit && threshold > limits.maxDepth) {
            limitHit = true;
            limitReason = "Max depth limit reached (" + std::to_string(limits.maxDepth) + ")";
        }

        auto tEnd = std::chrono::high_resolution_clock::now();
        result.executionTimeMs = std::chrono::duration<double, std::milli>(tEnd - tStart).count();
        result.nodesVisited = totalVisited;
        result.nodesExpanded = totalExpanded;
        // O(d) recursion stack + path vector (no open/closed hash maps)
        uint64_t stackBytes = static_cast<uint64_t>(std::max<size_t>(1, path.size() + 1)) * (sizeof(T) + 64ULL);
        result.peakMemoryBytes = stackBytes;

        if (found) {
            result.moveIds = path;
            result.moves = movesToStrings(path);
            result.solutionLength = static_cast<int>(path.size());
            result.validated = validateSolutionMoves(this->cube, path);
            result.solved = result.validated;
            if (!result.validated) {
                result.errorMessage = "IDA* solution failed validation.";
            }
        } else {
            result.limitReached = true;
            result.limitReason = limitReason;
        }

        result.stats.push_back({"heuristicSource", useEdgePDBs ? "max(CornerDB, EdgeDB1, EdgeDB2)" : "CornerDB (admissible)"});
        result.stats.push_back({"initialThreshold", std::to_string(initialThreshold)});
        result.stats.push_back({"finalThreshold", std::to_string(threshold)});
        result.stats.push_back({"iterations", std::to_string(result.thresholdHistory.size())});

        return result;
    }
};

#endif
