#include <iostream>
#include "../Models/BitBoardModel.cpp"
#include "../Models/OneDArrayModel.cpp"
#include "../Models/ThreeDArrayModel.cpp"
#include "../Solvers/AStar.hpp"
#include "../Solvers/Bfs.hpp"
#include "../Solvers/Dfs.hpp"
#include "../Solvers/IDDfs.hpp"
#include "../Solvers/SolverCommon.hpp"

int main() {
    BitBoardModel b;
    OneDArrayModel o;
    ThreeDArrayModel t;

    std::vector<Rubikscube::Move> testMoves = {
        Rubikscube::Move::R, Rubikscube::Move::U, Rubikscube::Move::FPRIME,
        Rubikscube::Move::L2, Rubikscube::Move::D, Rubikscube::Move::BPRIME
    };
    for (auto m : testMoves) {
        b.performMove(m);
        o.performMove(m);
        t.performMove(m);
    }
    for (int f = 0; f < 6; ++f) {
        for (int r = 0; r < 3; ++r) {
            for (int c = 0; c < 3; ++c) {
                if (b.getColor(f, r, c) != o.getColor(f, r, c) ||
                    b.getColor(f, r, c) != t.getColor(f, r, c)) {
                    std::cerr << "Model mismatch at " << f << "," << r << "," << c << "\n";
                    return 1;
                }
            }
        }
    }
    std::string err;
    if (!b.validateCubeState(err)) {
        std::cerr << "Validation failed: " << err << "\n";
        return 2;
    }

    std::string state = b.toStateString();
    BitBoardModel b2;
    if (!b2.fromStateString(state, err) || !(b == b2)) {
        std::cerr << "Roundtrip failed: " << err << "\n";
        return 3;
    }

    CornerDB cornerDB("PatternDatabase/Database/corner.pdb");
    cornerDB.createDatabase();
    EdgeDB edgeDB1("PatternDatabase/Database/edge1.pdb");
    edgeDB1.createDatabase(0);
    EdgeDB edgeDB2("PatternDatabase/Database/edge2.pdb");
    edgeDB2.createDatabase(6);

    CornerEncoder<BitBoardModel> ce;
    EdgeEncoder<BitBoardModel> ee1(0), ee2(6);
    std::cout << "PDB heuristics for 6-move scramble: corner=" << cornerDB.getDistance(ce.getRank(b))
              << " edge1=" << edgeDB1.getDistance(ee1.getRank(b))
              << " edge2=" << edgeDB2.getDistance(ee2.getRank(b)) << "\n";
    std::cout << "RSS bytes: " << getProcessMemoryBytes() << "\n";
    return 0;
}
