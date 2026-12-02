#ifndef SOLVER_COMMON_HPP
#define SOLVER_COMMON_HPP

#include <string>
#include <vector>
#include <utility>
#include <cstdint>
#include <chrono>
#include "../Models/Rubikscube.hpp"
#include "../Models/BitBoardModel.cpp"

#ifdef _WIN32
#ifndef NOMINMAX
#define NOMINMAX
#endif
#include <windows.h>
#include <psapi.h>
#endif

struct SolverLimits {
    int maxDepth = 20;
    uint64_t maxNodes = 1000000;
    uint64_t maxMemoryMB = 512;
    double timeoutMs = 15000.0;
};

struct ThresholdStep {
    int threshold;
    uint64_t nodesExpanded;
    uint64_t nodesVisited;
    double elapsedMs;
};

struct SolverResult {
    std::string algorithm;
    bool solved = false;
    bool limitReached = false;
    std::string limitReason;
    std::string errorMessage;
    std::vector<std::string> moves;
    std::vector<Rubikscube::Move> moveIds;
    int solutionLength = 0;
    double executionTimeMs = 0.0;
    uint64_t nodesVisited = 0;
    uint64_t nodesExpanded = 0;
    uint64_t peakMemoryBytes = 0;
    bool memoryMeasured = false;
    bool validated = false;
    std::vector<std::pair<std::string, std::string>> stats;
    std::vector<ThresholdStep> thresholdHistory;
};

inline uint64_t getProcessMemoryBytes() {
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS pmc;
    if (GetProcessMemoryInfo(GetCurrentProcess(), &pmc, sizeof(pmc))) {
        return static_cast<uint64_t>(pmc.WorkingSetSize);
    }
#endif
    return 0;
}

inline bool validateSolutionMoves(const BitBoardModel& initial, const std::vector<Rubikscube::Move>& moveIds) {
    BitBoardModel testCube = initial;
    for (size_t i = 0; i < moveIds.size(); ++i) {
        testCube.performMove(moveIds[i]);
    }
    return testCube.isSolved();
}

inline std::vector<std::string> movesToStrings(const std::vector<Rubikscube::Move>& moveIds) {
    BitBoardModel dummy;
    std::vector<std::string> out;
    out.reserve(moveIds.size());
    for (size_t i = 0; i < moveIds.size(); ++i) {
        out.push_back(dummy.getMove(static_cast<int>(moveIds[i])));
    }
    return out;
}

inline bool isRedundantMove(int prevMoveIdx, int nextMoveIdx) {
    if (prevMoveIdx < 0) return false;
    int prevFace = prevMoveIdx / 3;
    int nextFace = nextMoveIdx / 3;
    if (prevFace == nextFace) return true;
    // Canonical ordering for opposite faces: U(0)/D(1), L(2)/R(3), F(4)/B(5)
    // Enum order: U=0, D=1, L=2, R=3, F=4, B=5 (groups of 3)
    if ((prevFace ^ 1) == nextFace && nextFace < prevFace) return true;
    return false;
}

#endif
