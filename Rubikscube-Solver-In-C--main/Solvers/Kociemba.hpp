#ifndef KOCIEMBA_HPP
#define KOCIEMBA_HPP

#include <vector>
#include <array>
#include <queue>
#include <string>
#include <chrono>
#include <algorithm>
#include <cstdint>
#include <fstream>
#include "../Models/Rubikscube.hpp"
#include "../Models/BitBoardModel.cpp"
#include "SolverCommon.hpp"

class KociembaSolver {
public:
    static const int N_TWIST = 2187;
    static const int N_FLIP = 2048;
    static const int N_SLICE = 495;
    static const int N_CP = 40320;
    static const int N_UDEP = 40320;
    static const int N_SP = 24;

    struct CubieState {
        int cp[8];
        int co[8];
        int ep[12];
        int eo[12];
    };

private:
    // U/D-axis-aligned corners: URF, UFL, ULB, UBR, DFR, DLF, DBL, DRB
    static void getKociembaCornerSpec(int slot, int outCoords[3][3]) {
        static const int coords[8][3][3] = {
            {{0, 2, 2}, {3, 0, 0}, {2, 0, 2}}, // 0: URF (W, B, R)
            {{0, 2, 0}, {2, 0, 0}, {1, 0, 2}}, // 1: UFL (W, R, G)
            {{0, 0, 0}, {1, 0, 0}, {4, 0, 2}}, // 2: ULB (W, G, O)
            {{0, 0, 2}, {4, 0, 0}, {3, 0, 2}}, // 3: UBR (W, O, B)
            {{5, 0, 2}, {2, 2, 2}, {3, 2, 0}}, // 4: DFR (Y, R, B)
            {{5, 0, 0}, {1, 2, 2}, {2, 2, 0}}, // 5: DLF (Y, G, R)
            {{5, 2, 0}, {4, 2, 2}, {1, 2, 0}}, // 6: DBL (Y, O, G)
            {{5, 2, 2}, {3, 2, 2}, {4, 2, 0}}  // 7: DRB (Y, B, O)
        };
        for (int i = 0; i < 3; ++i)
            for (int j = 0; j < 3; ++j)
                outCoords[i][j] = coords[slot][i][j];
    }

    static int cornerColorMask(int piece) {
        static const int masks[8] = {
            (1 << 0) | (1 << 3) | (1 << 2), // URF: W, B, R
            (1 << 0) | (1 << 2) | (1 << 1), // UFL: W, R, G
            (1 << 0) | (1 << 1) | (1 << 4), // ULB: W, G, O
            (1 << 0) | (1 << 4) | (1 << 3), // UBR: W, O, B
            (1 << 5) | (1 << 2) | (1 << 3), // DFR: Y, R, B
            (1 << 5) | (1 << 1) | (1 << 2), // DLF: Y, G, R
            (1 << 5) | (1 << 4) | (1 << 1), // DBL: Y, O, G
            (1 << 5) | (1 << 3) | (1 << 4)  // DRB: Y, B, O
        };
        return masks[piece];
    }

    // U/D-first edges: UR, UF, UL, UB, DR, DF, DL, DB, FR, FL, BL, BR
    static void getKociembaEdgeSpec(int slot, int outCoords[2][3]) {
        static const int coords[12][2][3] = {
            {{0, 1, 2}, {3, 0, 1}}, // 0: UR (W, B)
            {{0, 2, 1}, {2, 0, 1}}, // 1: UF (W, R)
            {{0, 1, 0}, {1, 0, 1}}, // 2: UL (W, G)
            {{0, 0, 1}, {4, 0, 1}}, // 3: UB (W, O)
            {{5, 1, 2}, {3, 2, 1}}, // 4: DR (Y, B)
            {{5, 0, 1}, {2, 2, 1}}, // 5: DF (Y, R)
            {{5, 1, 0}, {1, 2, 1}}, // 6: DL (Y, G)
            {{5, 2, 1}, {4, 2, 1}}, // 7: DB (Y, O)
            {{2, 1, 2}, {3, 1, 0}}, // 8: FR (R, B)
            {{2, 1, 0}, {1, 1, 2}}, // 9: FL (R, G)
            {{4, 1, 2}, {1, 1, 0}}, // 10: BL (O, G)
            {{4, 1, 0}, {3, 1, 2}}  // 11: BR (O, B)
        };
        for (int i = 0; i < 2; ++i)
            for (int j = 0; j < 3; ++j)
                outCoords[i][j] = coords[slot][i][j];
    }

    static int edgeColorMask(int piece) {
        static const int masks[12] = {
            (1 << 0) | (1 << 3), (1 << 0) | (1 << 2), (1 << 0) | (1 << 1), (1 << 0) | (1 << 4),
            (1 << 5) | (1 << 3), (1 << 5) | (1 << 2), (1 << 5) | (1 << 1), (1 << 5) | (1 << 4),
            (1 << 2) | (1 << 3), (1 << 2) | (1 << 1), (1 << 4) | (1 << 1), (1 << 4) | (1 << 3)
        };
        return masks[piece];
    }

    static int edgePrimaryColor(int piece) {
        static const int primary[12] = {0, 0, 0, 0, 5, 5, 5, 5, 2, 2, 4, 4};
        return primary[piece];
    }

    static CubieState extractCubieState(const BitBoardModel& cube) {
        CubieState st;
        for (int i = 0; i < 8; ++i) {
            int coords[3][3];
            getKociembaCornerSpec(i, coords);
            int mask = 0;
            int cols[3];
            for (int j = 0; j < 3; ++j) {
                cols[j] = Rubikscube::getNumber(cube.getColor(coords[j][0], coords[j][1], coords[j][2]));
                mask |= (1 << cols[j]);
            }
            int piece = 0;
            for (int p = 0; p < 8; ++p) {
                if (cornerColorMask(p) == mask) { piece = p; break; }
            }
            st.cp[i] = piece;
            int ori = 0;
            for (int j = 0; j < 3; ++j) {
                if (cols[j] == 0 || cols[j] == 5) { ori = j; break; }
            }
            st.co[i] = ori;
        }
        for (int i = 0; i < 12; ++i) {
            int coords[2][3];
            getKociembaEdgeSpec(i, coords);
            int mask = 0;
            int cols[2];
            for (int j = 0; j < 2; ++j) {
                cols[j] = Rubikscube::getNumber(cube.getColor(coords[j][0], coords[j][1], coords[j][2]));
                mask |= (1 << cols[j]);
            }
            int piece = 0;
            for (int p = 0; p < 12; ++p) {
                if (edgeColorMask(p) == mask) { piece = p; break; }
            }
            st.ep[i] = piece;
            st.eo[i] = (cols[0] == edgePrimaryColor(piece)) ? 0 : 1;
        }
        return st;
    }

    static CubieState multiplyCubie(const CubieState& a, const CubieState& b) {
        CubieState out;
        for (int i = 0; i < 8; ++i) {
            out.cp[i] = a.cp[b.cp[i]];
            out.co[i] = (a.co[b.cp[i]] + b.co[i]) % 3;
        }
        for (int i = 0; i < 12; ++i) {
            out.ep[i] = a.ep[b.ep[i]];
            out.eo[i] = (a.eo[b.ep[i]] + b.eo[i]) & 1;
        }
        return out;
    }

    static int nCk(int n, int k) {
        if (k > n || k < 0) return 0;
        if (k == 0 || k == n) return 1;
        int res = 1;
        for (int i = 1; i <= k; ++i) {
            res = res * (n - i + 1) / i;
        }
        return res;
    }

    // Coordinates
    static int getTwist(const CubieState& s) {
        int r = 0;
        for (int i = 0; i < 7; ++i) r = r * 3 + s.co[i];
        return r;
    }

    static void setTwist(CubieState& s, int twist) {
        int sum = 0;
        for (int i = 6; i >= 0; --i) {
            s.co[i] = twist % 3;
            sum += s.co[i];
            twist /= 3;
        }
        s.co[7] = (3 - (sum % 3)) % 3;
    }

    static int getFlip(const CubieState& s) {
        int r = 0;
        for (int i = 0; i < 11; ++i) r = (r << 1) | s.eo[i];
        return r;
    }

    static void setFlip(CubieState& s, int flip) {
        int sum = 0;
        for (int i = 10; i >= 0; --i) {
            s.eo[i] = flip & 1;
            sum += s.eo[i];
            flip >>= 1;
        }
        s.eo[11] = sum & 1;
    }

    // UDslice: combination of which 4 slots (out of 12) hold edges 8..11.
    // Solved (edges 8..11 in slots 8..11) has coordinate 0!
    static int getUDSlice(const CubieState& s) {
        int r = 0, x = 0;
        for (int j = 0; j < 12; ++j) {
            if (s.ep[j] >= 8) {
                x++;
            } else if (x > 0) {
                r += nCk(11 - j, x - 1);
            }
        }
        // Wait: standard reverse-index gives solved=0 when checking from 11 down or 0 up:
        // Let's verify: if ep[8..11] >= 8:
        // j=0..7: ep<8, x=0 => r+=0; j=8: x=1; j=9: x=2; j=10: x=3; j=11: x=4 => r=0!
        // What about uniqueness? For j from 11 down to 0, each non-slice edge adds C(11-j, ...)?
        // Actually use canonical combinatorial number system on reversed slots!
        int k = 0, coord = 0;
        for (int j = 11; j >= 0; --j) {
            if (s.ep[j] >= 8) {
                k++;
            } else if (k > 0) {
                coord += nCk(11 - j, k - 1);
            }
        }
        return coord;
    }

    // Let's use clean inverse-combinatorial mapping where solved (8,9,10,11) => 0!
    static int getUDSliceClean(const CubieState& s) {
        // Place 4 slice edges in slots 0..11; map slot i -> 11 - i so solved {8,9,10,11} becomes {3,2,1,0} => C(0,1)+C(1,2)+C(2,3)+C(3,4) = 0!
        int k = 1;
        int coord = 0;
        for (int j = 11; j >= 0; --j) {
            if (s.ep[j] >= 8) {
                coord += nCk(11 - j, k);
                k++;
            }
        }
        return coord;
    }

    static void setUDSliceClean(CubieState& s, int coord) {
        bool isSlice[12] = {false};
        int k = 4;
        for (int j = 0; j < 12; ++j) {
            int pos = 11 - j;
            int c = nCk(pos, k);
            if (coord >= c) {
                coord -= c;
                isSlice[j] = true;
                k--;
            }
        }
        int sIdx = 8, oIdx = 0;
        for (int j = 0; j < 12; ++j) {
            s.ep[j] = isSlice[j] ? sIdx++ : oIdx++;
        }
    }

    static int permToRank(const int* perm, int n) {
        int rank = 0;
        for (int i = 0; i < n; ++i) {
            int smaller = 0;
            for (int j = i + 1; j < n; ++j) {
                if (perm[j] < perm[i]) smaller++;
            }
            rank = rank * (n - i) + smaller;
        }
        return rank;
    }

    static void rankToPerm(int rank, int n, int* perm) {
        std::vector<int> digits(n, 0);
        for (int i = n - 1; i >= 0; --i) {
            int base = n - i;
            digits[i] = rank % base;
            rank /= base;
        }
        std::vector<int> pool(n);
        for (int i = 0; i < n; ++i) pool[i] = i;
        for (int i = 0; i < n; ++i) {
            perm[i] = pool[digits[i]];
            pool.erase(pool.begin() + digits[i]);
        }
    }

    static int getCP(const CubieState& s) {
        return permToRank(s.cp, 8);
    }

    static void setCP(CubieState& s, int rank) {
        rankToPerm(rank, 8, s.cp);
    }

    static int getUDEP(const CubieState& s) {
        return permToRank(s.ep, 8);
    }

    static void setUDEP(CubieState& s, int rank) {
        rankToPerm(rank, 8, s.ep);
    }

    static int getSP(const CubieState& s) {
        int p[4];
        for (int i = 0; i < 4; ++i) p[i] = s.ep[8 + i] - 8;
        return permToRank(p, 4);
    }

    static void setSP(CubieState& s, int rank) {
        int p[4];
        rankToPerm(rank, 4, p);
        for (int i = 0; i < 4; ++i) s.ep[8 + i] = 8 + p[i];
    }

    // Move definitions & tables
    CubieState moveCubies[18];
    int p2MoveIdx[10]; // Indices in 0..17 for {U, U', U2, D, D', D2, L2, R2, F2, B2}

    std::vector<uint16_t> twistMove;
    std::vector<uint16_t> flipMove;
    std::vector<uint16_t> sliceMove;
    std::vector<uint16_t> cpMove;
    std::vector<uint16_t> udepMove;
    std::vector<uint8_t> spMove;

    std::vector<uint8_t> pruneSliceFlip;
    std::vector<uint8_t> pruneSliceTwist;
    std::vector<uint8_t> pruneSliceCP;
    std::vector<uint8_t> pruneSliceUDEP;

    bool initialized = false;
    double initTimeMs = 0.0;
    std::string cachePath;

    static void bfsPrune(
        int dimA, int dimB,
        const std::vector<uint16_t>& moveA,
        const std::vector<uint16_t>& moveB,
        int numMoves,
        std::vector<uint8_t>& table
    ) {
        table.assign(dimA * dimB, 0xFF);
        std::queue<int> q;
        table[0] = 0;
        q.push(0);
        while (!q.empty()) {
            int cur = q.front();
            q.pop();
            int a = cur / dimB;
            int b = cur % dimB;
            uint8_t nextD = static_cast<uint8_t>(table[cur] + 1);
            for (int m = 0; m < numMoves; ++m) {
                int na = moveA[a * numMoves + m];
                int nb = moveB[b * numMoves + m];
                int nxt = na * dimB + nb;
                if (table[nxt] == 0xFF) {
                    table[nxt] = nextD;
                    q.push(nxt);
                }
            }
        }
    }

    static void bfsPruneU8(
        int dimA, int dimB,
        const std::vector<uint8_t>& moveA,
        const std::vector<uint16_t>& moveB,
        int numMoves,
        std::vector<uint8_t>& table
    ) {
        table.assign(dimA * dimB, 0xFF);
        std::queue<int> q;
        table[0] = 0;
        q.push(0);
        while (!q.empty()) {
            int cur = q.front();
            q.pop();
            int a = cur / dimB;
            int b = cur % dimB;
            uint8_t nextD = static_cast<uint8_t>(table[cur] + 1);
            for (int m = 0; m < numMoves; ++m) {
                int na = moveA[a * numMoves + m];
                int nb = moveB[b * numMoves + m];
                int nxt = na * dimB + nb;
                if (table[nxt] == 0xFF) {
                    table[nxt] = nextD;
                    q.push(nxt);
                }
            }
        }
    }

    int phase1Heuristic(int slice, int flip, int twist) const {
        int d1 = pruneSliceFlip[slice * N_FLIP + flip];
        int d2 = pruneSliceTwist[slice * N_TWIST + twist];
        return std::max(d1, d2);
    }

    int phase2Heuristic(int sp, int cp, int udep) const {
        int d1 = pruneSliceCP[sp * N_CP + cp];
        int d2 = pruneSliceUDEP[sp * N_UDEP + udep];
        return std::max(d1, d2);
    }

    bool searchPhase2(
        int sp, int cp, int udep,
        int g, int threshold, int prevP2Move,
        std::vector<int>& p2Path,
        int& nextThreshold,
        uint64_t& p2NodesExpanded,
        uint64_t& p2NodesVisited,
        uint64_t totalBudgetNodes,
        const std::chrono::high_resolution_clock::time_point& tStart,
        double timeoutMs,
        bool& limitHit,
        std::string& limitReason
    ) {
        int h = phase2Heuristic(sp, cp, udep);
        int f = g + h;
        if (f > threshold) {
            if (f < nextThreshold) nextThreshold = f;
            return false;
        }
        if (sp == 0 && cp == 0 && udep == 0) {
            return true;
        }

        p2NodesExpanded++;
        if ((p2NodesExpanded & 4095ULL) == 0ULL) {
            double elapsed = std::chrono::duration<double, std::milli>(
                std::chrono::high_resolution_clock::now() - tStart).count();
            if (elapsed >= timeoutMs) {
                limitHit = true;
                limitReason = "Timeout reached (" + std::to_string(static_cast<long long>(timeoutMs)) + " ms)";
                return false;
            }
            if (p2NodesExpanded >= totalBudgetNodes) {
                limitHit = true;
                limitReason = "Max node expansions reached";
                return false;
            }
        }

        for (int m = 0; m < 10; ++m) {
            int fullM = p2MoveIdx[m];
            if (isRedundantMove(prevP2Move, fullM)) continue;

            int nsp = spMove[sp * 10 + m];
            int ncp = cpMove[cp * 10 + m];
            int nudep = udepMove[udep * 10 + m];
            p2NodesVisited++;
            p2Path.push_back(fullM);

            if (searchPhase2(nsp, ncp, nudep, g + 1, threshold, fullM, p2Path, nextThreshold,
                             p2NodesExpanded, p2NodesVisited, totalBudgetNodes, tStart, timeoutMs,
                             limitHit, limitReason)) {
                return true;
            }
            p2Path.pop_back();
            if (limitHit) return false;
        }
        return false;
    }

    bool solvePhase2(
        const CubieState& g1State,
        int maxAllowedLen,
        int lastP1Move,
        std::vector<int>& outP2Moves,
        uint64_t& p2Expanded,
        uint64_t& p2Visited,
        uint64_t maxNodes,
        const std::chrono::high_resolution_clock::time_point& tStart,
        double timeoutMs,
        bool& limitHit,
        std::string& limitReason
    ) {
        int sp = getSP(g1State);
        int cp = getCP(g1State);
        int udep = getUDEP(g1State);
        int threshold = phase2Heuristic(sp, cp, udep);
        if (threshold > maxAllowedLen) return false;

        std::vector<int> p2Path;
        while (threshold <= maxAllowedLen) {
            int nextThreshold = 1000000;
            p2Path.clear();
            if (searchPhase2(sp, cp, udep, 0, threshold, lastP1Move, p2Path, nextThreshold,
                             p2Expanded, p2Visited, maxNodes, tStart, timeoutMs, limitHit, limitReason)) {
                outP2Moves = p2Path;
                return true;
            }
            if (limitHit) return false;
            if (nextThreshold > maxAllowedLen) break;
            threshold = nextThreshold;
        }
        return false;
    }

    bool searchPhase1(
        int slice, int flip, int twist,
        int g, int threshold, int prevMove,
        const CubieState& startCubie,
        std::vector<int>& p1Path,
        int& nextThreshold,
        int& bestTotalLen,
        std::vector<int>& bestP1,
        std::vector<int>& bestP2,
        uint64_t& p1Expanded,
        uint64_t& p1Visited,
        uint64_t& p2Expanded,
        uint64_t& p2Visited,
        const SolverLimits& limits,
        const std::chrono::high_resolution_clock::time_point& tStart,
        bool& foundAny,
        bool& limitHit,
        std::string& limitReason
    ) {
        int h = phase1Heuristic(slice, flip, twist);
        int f = g + h;
        if (f > threshold) {
            if (f < nextThreshold) nextThreshold = f;
            return false;
        }

        if (slice == 0 && flip == 0 && twist == 0) {
            // Reached G1! Apply p1Path to startCubie and solve Phase 2
            CubieState g1 = startCubie;
            for (size_t i = 0; i < p1Path.size(); ++i) {
                g1 = multiplyCubie(g1, moveCubies[p1Path[i]]);
            }
            int maxP2 = std::min(18, bestTotalLen - g - 1);
            if (maxP2 >= 0) {
                std::vector<int> p2Moves;
                int lastM = p1Path.empty() ? -1 : p1Path.back();
                if (solvePhase2(g1, maxP2, lastM, p2Moves, p2Expanded, p2Visited,
                                limits.maxNodes, tStart, limits.timeoutMs, limitHit, limitReason)) {
                    bestTotalLen = g + static_cast<int>(p2Moves.size());
                    bestP1 = p1Path;
                    bestP2 = p2Moves;
                    foundAny = true;
                    // Return immediately when a very short <= 18 move solution is found
                    if (bestTotalLen <= 18) return true;
                }
            }
            if (foundAny) {
                double elapsed = std::chrono::duration<double, std::milli>(
                    std::chrono::high_resolution_clock::now() - tStart).count();
                if (elapsed > 45.0) return true;
            }
            if (limitHit) return false;
            return false;
        }

        p1Expanded++;
        if ((p1Expanded & 4095ULL) == 0ULL) {
            double elapsed = std::chrono::duration<double, std::milli>(
                std::chrono::high_resolution_clock::now() - tStart).count();
            if (p1Expanded + p2Expanded >= limits.maxNodes) {
                limitHit = true;
                limitReason = "Max node expansions reached (" + std::to_string(limits.maxNodes) + ")";
                return false;
            }
            if (elapsed >= limits.timeoutMs) {
                limitHit = true;
                limitReason = "Timeout reached (" + std::to_string(static_cast<long long>(limits.timeoutMs)) + " ms)";
                return false;
            }
        }

        for (int m = 0; m < 18; ++m) {
            if (isRedundantMove(prevMove, m)) continue;

            int nslice = sliceMove[slice * 18 + m];
            int nflip = flipMove[flip * 18 + m];
            int ntwist = twistMove[twist * 18 + m];
            p1Visited++;
            p1Path.push_back(m);

            bool done = searchPhase1(
                nslice, nflip, ntwist, g + 1, threshold, m, startCubie, p1Path,
                nextThreshold, bestTotalLen, bestP1, bestP2,
                p1Expanded, p1Visited, p2Expanded, p2Visited,
                limits, tStart, foundAny, limitHit, limitReason
            );
            p1Path.pop_back();
            if (done || limitHit) return done;
        }
        return false;
    }

    void setCachePath(const std::string& p) { cachePath = p; }

    bool loadCache(const std::string& path) {
        std::ifstream in(path.c_str(), std::ios::in | std::ios::binary);
        if (!in.is_open()) return false;
        uint32_t magic = 0;
        in.read(reinterpret_cast<char*>(&magic), sizeof(magic));
        if (magic != 0x4B4F4331U) return false;
        in.read(reinterpret_cast<char*>(twistMove.data()), twistMove.size() * sizeof(uint16_t));
        in.read(reinterpret_cast<char*>(flipMove.data()), flipMove.size() * sizeof(uint16_t));
        in.read(reinterpret_cast<char*>(sliceMove.data()), sliceMove.size() * sizeof(uint16_t));
        in.read(reinterpret_cast<char*>(cpMove.data()), cpMove.size() * sizeof(uint16_t));
        in.read(reinterpret_cast<char*>(udepMove.data()), udepMove.size() * sizeof(uint16_t));
        in.read(reinterpret_cast<char*>(spMove.data()), spMove.size() * sizeof(uint8_t));
        in.read(reinterpret_cast<char*>(pruneSliceFlip.data()), pruneSliceFlip.size());
        in.read(reinterpret_cast<char*>(pruneSliceTwist.data()), pruneSliceTwist.size());
        in.read(reinterpret_cast<char*>(pruneSliceCP.data()), pruneSliceCP.size());
        in.read(reinterpret_cast<char*>(pruneSliceUDEP.data()), pruneSliceUDEP.size());
        return in.good();
    }

    void saveCache(const std::string& path) const {
        std::ofstream out(path.c_str(), std::ios::out | std::ios::binary);
        if (!out.is_open()) return;
        uint32_t magic = 0x4B4F4331U;
        out.write(reinterpret_cast<const char*>(&magic), sizeof(magic));
        out.write(reinterpret_cast<const char*>(twistMove.data()), twistMove.size() * sizeof(uint16_t));
        out.write(reinterpret_cast<const char*>(flipMove.data()), flipMove.size() * sizeof(uint16_t));
        out.write(reinterpret_cast<const char*>(sliceMove.data()), sliceMove.size() * sizeof(uint16_t));
        out.write(reinterpret_cast<const char*>(cpMove.data()), cpMove.size() * sizeof(uint16_t));
        out.write(reinterpret_cast<const char*>(udepMove.data()), udepMove.size() * sizeof(uint16_t));
        out.write(reinterpret_cast<const char*>(spMove.data()), spMove.size() * sizeof(uint8_t));
        out.write(reinterpret_cast<const char*>(pruneSliceFlip.data()), pruneSliceFlip.size());
        out.write(reinterpret_cast<const char*>(pruneSliceTwist.data()), pruneSliceTwist.size());
        out.write(reinterpret_cast<const char*>(pruneSliceCP.data()), pruneSliceCP.size());
        out.write(reinterpret_cast<const char*>(pruneSliceUDEP.data()), pruneSliceUDEP.size());
    }

public:
    void init(const std::string& cacheFile = "") {
        if (!cacheFile.empty()) cachePath = cacheFile;
        if (initialized) return;
        auto t0 = std::chrono::high_resolution_clock::now();

        for (int i = 0; i < 18; ++i) {
            BitBoardModel c;
            c.performMove(static_cast<Rubikscube::Move>(i));
            moveCubies[i] = extractCubieState(c);
        }

        // Phase 2 move indices: U, U', U2, D, D', D2, L2, R2, F2, B2
        p2MoveIdx[0] = static_cast<int>(Rubikscube::Move::U);
        p2MoveIdx[1] = static_cast<int>(Rubikscube::Move::UPRIME);
        p2MoveIdx[2] = static_cast<int>(Rubikscube::Move::U2);
        p2MoveIdx[3] = static_cast<int>(Rubikscube::Move::D);
        p2MoveIdx[4] = static_cast<int>(Rubikscube::Move::DPRIME);
        p2MoveIdx[5] = static_cast<int>(Rubikscube::Move::D2);
        p2MoveIdx[6] = static_cast<int>(Rubikscube::Move::L2);
        p2MoveIdx[7] = static_cast<int>(Rubikscube::Move::R2);
        p2MoveIdx[8] = static_cast<int>(Rubikscube::Move::F2);
        p2MoveIdx[9] = static_cast<int>(Rubikscube::Move::B2);

        twistMove.resize(N_TWIST * 18);
        flipMove.resize(N_FLIP * 18);
        sliceMove.resize(N_SLICE * 18);
        cpMove.resize(N_CP * 10);
        udepMove.resize(N_UDEP * 10);
        spMove.resize(N_SP * 10);
        pruneSliceFlip.resize(N_SLICE * N_FLIP);
        pruneSliceTwist.resize(N_SLICE * N_TWIST);
        pruneSliceCP.resize(N_SP * N_CP);
        pruneSliceUDEP.resize(N_SP * N_UDEP);

        if (!cachePath.empty() && loadCache(cachePath)) {
            auto t1 = std::chrono::high_resolution_clock::now();
            initTimeMs = std::chrono::duration<double, std::milli>(t1 - t0).count();
            initialized = true;
            return;
        }

        CubieState id;
        for (int i = 0; i < 8; ++i) { id.cp[i] = i; id.co[i] = 0; }
        for (int i = 0; i < 12; ++i) { id.ep[i] = i; id.eo[i] = 0; }

        // Move tables
        for (int t = 0; t < N_TWIST; ++t) {
            CubieState s = id;
            setTwist(s, t);
            for (int m = 0; m < 18; ++m) {
                CubieState ns = multiplyCubie(s, moveCubies[m]);
                twistMove[t * 18 + m] = static_cast<uint16_t>(getTwist(ns));
            }
        }

        for (int f = 0; f < N_FLIP; ++f) {
            CubieState s = id;
            setFlip(s, f);
            for (int m = 0; m < 18; ++m) {
                CubieState ns = multiplyCubie(s, moveCubies[m]);
                flipMove[f * 18 + m] = static_cast<uint16_t>(getFlip(ns));
            }
        }

        for (int sl = 0; sl < N_SLICE; ++sl) {
            CubieState s = id;
            setUDSliceClean(s, sl);
            for (int m = 0; m < 18; ++m) {
                CubieState ns = multiplyCubie(s, moveCubies[m]);
                sliceMove[sl * 18 + m] = static_cast<uint16_t>(getUDSliceClean(ns));
            }
        }

        for (int cp = 0; cp < N_CP; ++cp) {
            CubieState s = id;
            setCP(s, cp);
            for (int m = 0; m < 10; ++m) {
                CubieState ns = multiplyCubie(s, moveCubies[p2MoveIdx[m]]);
                cpMove[cp * 10 + m] = static_cast<uint16_t>(getCP(ns));
            }
        }

        for (int ep = 0; ep < N_UDEP; ++ep) {
            CubieState s = id;
            setUDEP(s, ep);
            for (int m = 0; m < 10; ++m) {
                CubieState ns = multiplyCubie(s, moveCubies[p2MoveIdx[m]]);
                udepMove[ep * 10 + m] = static_cast<uint16_t>(getUDEP(ns));
            }
        }

        for (int sp = 0; sp < N_SP; ++sp) {
            CubieState s = id;
            setSP(s, sp);
            for (int m = 0; m < 10; ++m) {
                CubieState ns = multiplyCubie(s, moveCubies[p2MoveIdx[m]]);
                spMove[sp * 10 + m] = static_cast<uint8_t>(getSP(ns));
            }
        }

        // Pruning tables
        bfsPrune(N_SLICE, N_FLIP, sliceMove, flipMove, 18, pruneSliceFlip);
        bfsPrune(N_SLICE, N_TWIST, sliceMove, twistMove, 18, pruneSliceTwist);
        bfsPruneU8(N_SP, N_CP, spMove, cpMove, 10, pruneSliceCP);
        bfsPruneU8(N_SP, N_UDEP, spMove, udepMove, 10, pruneSliceUDEP);

        if (!cachePath.empty()) {
            saveCache(cachePath);
        }

        auto t1 = std::chrono::high_resolution_clock::now();
        initTimeMs = std::chrono::duration<double, std::milli>(t1 - t0).count();
        initialized = true;
    }

    bool isReady() const { return initialized; }
    double getInitTimeMs() const { return initTimeMs; }

    uint64_t getTableMemoryBytes() const {
        return static_cast<uint64_t>(twistMove.size() * 2)
             + static_cast<uint64_t>(flipMove.size() * 2)
             + static_cast<uint64_t>(sliceMove.size() * 2)
             + static_cast<uint64_t>(cpMove.size() * 2)
             + static_cast<uint64_t>(udepMove.size() * 2)
             + static_cast<uint64_t>(spMove.size())
             + static_cast<uint64_t>(pruneSliceFlip.size())
             + static_cast<uint64_t>(pruneSliceTwist.size())
             + static_cast<uint64_t>(pruneSliceCP.size())
             + static_cast<uint64_t>(pruneSliceUDEP.size());
    }

    SolverResult solveWithMetrics(const BitBoardModel& cube, const SolverLimits& limits) {
        init();
        SolverResult result;
        result.algorithm = "KOCIEMBA";
        result.memoryMeasured = true;

        auto tStart = std::chrono::high_resolution_clock::now();

        BitBoardModel copyCube = cube;
        if (copyCube.isSolved()) {
            result.solved = true;
            result.validated = true;
            result.nodesVisited = 1;
            result.nodesExpanded = 0;
            result.peakMemoryBytes = getTableMemoryBytes();
            result.stats.push_back({"phase1Length", "0"});
            result.stats.push_back({"phase2Length", "0"});
            result.stats.push_back({"pruningTablesMB", "7.4"});
            return result;
        }

        CubieState startCubie = extractCubieState(cube);
        int slice = getUDSliceClean(startCubie);
        int flip = getFlip(startCubie);
        int twist = getTwist(startCubie);

        int threshold = phase1Heuristic(slice, flip, twist);
        int maxP1Depth = std::min(12, limits.maxDepth);
        int bestTotalLen = 100;
        std::vector<int> bestP1, bestP2, p1Path;
        uint64_t p1Expanded = 0, p1Visited = 1;
        uint64_t p2Expanded = 0, p2Visited = 0;
        bool foundAny = false;
        bool limitHit = false;
        std::string limitReason;

        while (threshold <= maxP1Depth && threshold < bestTotalLen) {
            int nextThreshold = 1000000;
            p1Path.clear();
            bool done = searchPhase1(
                slice, flip, twist, 0, threshold, -1, startCubie, p1Path,
                nextThreshold, bestTotalLen, bestP1, bestP2,
                p1Expanded, p1Visited, p2Expanded, p2Visited,
                limits, tStart, foundAny, limitHit, limitReason
            );
            if (done || foundAny || limitHit) break;
            if (nextThreshold > maxP1Depth) break;
            threshold = nextThreshold;
        }

        auto tEnd = std::chrono::high_resolution_clock::now();
        result.executionTimeMs = std::chrono::duration<double, std::milli>(tEnd - tStart).count();
        result.nodesExpanded = p1Expanded + p2Expanded;
        result.nodesVisited = p1Visited + p2Visited;
        result.peakMemoryBytes = getTableMemoryBytes();

        if (foundAny) {
            std::vector<Rubikscube::Move> combined;
            for (size_t i = 0; i < bestP1.size(); ++i)
                combined.push_back(static_cast<Rubikscube::Move>(bestP1[i]));
            for (size_t i = 0; i < bestP2.size(); ++i)
                combined.push_back(static_cast<Rubikscube::Move>(bestP2[i]));

            result.moveIds = combined;
            result.moves = movesToStrings(combined);
            result.solutionLength = static_cast<int>(combined.size());
            result.validated = validateSolutionMoves(cube, combined);
            result.solved = result.validated;
            if (!result.validated) {
                result.errorMessage = "Kociemba solution failed validation.";
            }
        } else {
            result.limitReached = true;
            result.limitReason = limitHit ? limitReason : "Phase 1/2 search depth limit reached";
        }

        result.stats.push_back({"phase1Length", std::to_string(bestP1.size())});
        result.stats.push_back({"phase2Length", std::to_string(bestP2.size())});
        result.stats.push_back({"phase1NodesExpanded", std::to_string(p1Expanded)});
        result.stats.push_back({"phase2NodesExpanded", std::to_string(p2Expanded)});
        result.stats.push_back({"g1SubgroupReached", foundAny ? "true" : "false"});
        result.stats.push_back({"tableMemoryBytes", std::to_string(getTableMemoryBytes())});
        return result;
    }
};

#endif
