#include <iostream>
#include <chrono>
#include "../Models/BitBoardModel.cpp"
#include "../Solvers/AStar.hpp"

int main() {
    CornerDB cornerDB("PatternDatabase/Database/corner.pdb");
    cornerDB.createDatabase();
    EdgeDB edgeDB1("PatternDatabase/Database/edge1.pdb");
    edgeDB1.createDatabase(0);
    EdgeDB edgeDB2("PatternDatabase/Database/edge2.pdb");
    edgeDB2.createDatabase(6);

    BitBoardModel b;
    std::vector<Rubikscube::Move> testMoves = {
        Rubikscube::Move::R, Rubikscube::Move::U, Rubikscube::Move::FPRIME,
        Rubikscube::Move::L2, Rubikscube::Move::D, Rubikscube::Move::BPRIME
    };
    for (auto m : testMoves) b.performMove(m);

    auto t0 = std::chrono::high_resolution_clock::now();
    AStar<BitBoardModel> solver(b, cornerDB, edgeDB1, edgeDB2);
    solver.solve();
    auto t1 = std::chrono::high_resolution_clock::now();
    std::cout << "Elapsed ms: " << std::chrono::duration_cast<std::chrono::milliseconds>(t1 - t0).count() << "\n";
    return 0;
}
