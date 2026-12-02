#ifndef ASTAR_H
#define ASTAR_H

#include "../Utils/GenericRubiksHash.hpp"
#include "../PatternDatabase/CornerDatabase/CreateCornerDatabase.cpp"
#include "../PatternDatabase/EdgeDatabase/CreateEdgeDatabase.cpp"
#include "SolverCommon.hpp"
#include<unordered_map>
#include<queue>
#include<algorithm>
#include<chrono>

template<class T>
class AStar{
private:
    T cube;
    unordered_map<T,int,GenericHash> Dist;
    unordered_map<T,Rubikscube::Move,GenericHash> Parent;
    CornerDB &cornerDB;
    EdgeDB &edgeDB1 , &edgeDB2;
    CornerEncoder<T> cornerEncoder;
    EdgeEncoder<T> EdgeEncoder1 , EdgeEncoder2;
    
    class Node {
    public:
        T cube;
        int depth;
        int herustic;

        Node(T cube, int depth , int herustic){
            this -> cube = cube;
            this -> depth = depth;
            this -> herustic = herustic;
        }
    };

    class CompareNode{
    public:
        bool operator()(const Node &a , const Node &b){
            return (a.depth+a.herustic) > (b.depth+b.herustic);
        } 
    };

public:

   AStar(T cube, CornerDB &cornerDB, EdgeDB &db1, EdgeDB &db2) 
        : cube(cube), cornerDB(cornerDB), edgeDB1(db1), edgeDB2(db2), 
          EdgeEncoder1(0), EdgeEncoder2(6) {}

    int getHerustic(T &cube){
        int cornerRank = cornerEncoder.getRank(cube);
        // Edge PDBs are disabled until their orientation encoding is repaired.
        return cornerDB.getDistance(cornerRank);
    }

    void solve(){
        if (this->cube.isSolved()) {
            cout << "Cube is already solved!\n";
            return;
        }

        priority_queue<Node,vector<Node>,CompareNode> pq;

        pq.push(Node(this->cube,0,0));
        Parent[this->cube] = Rubikscube::Move::stop;
        Dist[cube] = 0;

        // cout << "hello\n";

        bool flag = false;
        while(!pq.empty()){
            Node node = pq.top();
            pq.pop();

            if(Dist.find(node.cube) != Dist.end()){
                if(Dist[node.cube] < node.depth){
                    continue;
                }
            }

            // cout << "Hello\n";

            for(int i = 0; i < 18; ++i){
                node.cube.performMove(static_cast<Rubikscube::Move>(i));
                // cout << "getting index" << endl;
                int currHerustic = this -> getHerustic(node.cube);

                // cout << "inside for loop\n";

                if((Dist.find(node.cube) == Dist.end()) || (Dist[node.cube] > node.depth+1)){
                    Dist[node.cube] = node.depth + 1;
                    Parent[node.cube] = static_cast<Rubikscube::Move>(i);
                    pq.push(Node(node.cube,node.depth+1,currHerustic));
                }

                if(node.cube.isSolved()){
                    flag=true;
                    break;
                }
                else {
                    node.cube.invertMove(static_cast<Rubikscube::Move>(i));
                }
            }

            if(flag){
                break;
            }
        }

        // cout << flag << endl;

        if(!flag){
            cout << "Solution not found\n";
            return ;
        }

        printMove();
        Parent.clear();
        Dist.clear();
    }

    void printMove() {
        vector<Rubikscube::Move> moves;
        T tempCube; 

        while (Parent[tempCube] != Rubikscube::Move::stop) {
            moves.push_back(Parent[tempCube]);
            tempCube.invertMove(Parent[tempCube]);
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
        result.algorithm = "ASTAR";
        result.memoryMeasured = true;

        auto tStart = std::chrono::high_resolution_clock::now();
        uint64_t baseRss = getProcessMemoryBytes();

        if (this->cube.isSolved()) {
            result.solved = true;
            result.validated = true;
            result.executionTimeMs = 0.0;
            result.nodesVisited = 1;
            result.nodesExpanded = 0;
            result.peakMemoryBytes = 0;
            result.stats.push_back({"heuristicSource", "CornerDB (edge PDBs disabled)"});
            return result;
        }

        struct Record { int depth; Rubikscube::Move parent; };
        unordered_map<T,Record,GenericHash> records;

        priority_queue<Node, vector<Node>, CompareNode> pq;
        int startH = this->getHerustic(this->cube);
        pq.push(Node(this->cube, 0, startH));
        records.emplace(this->cube, Record{0, Rubikscube::Move::stop});

        uint64_t nodesVisited = 1;
        uint64_t nodesExpanded = 0;
        uint64_t redundantMovesPruned = 0;
        uint64_t peakSearchBytes = 0;
        size_t maxQueueSize = 1;
        bool found = false;

        auto updateMem = [&]() {
            uint64_t rssNow = getProcessMemoryBytes();
            uint64_t rssDelta = (rssNow > baseRss) ? (rssNow - baseRss) : 0;
            uint64_t estStruct = static_cast<uint64_t>(records.size()) * (sizeof(T) + sizeof(Record) + 40ULL)
                               + static_cast<uint64_t>(pq.size()) * sizeof(Node);
            uint64_t currMem = max(rssDelta, estStruct);
            if (currMem > peakSearchBytes) peakSearchBytes = currMem;
        };

        while (!pq.empty()) {
            Node node = pq.top();
            pq.pop();

            auto current = records.find(node.cube);
            if (current != records.end() && current->second.depth < node.depth) {
                continue;
            }

            if (node.cube.isSolved()) {
                found = true;
                break;
            }
            if (nodesExpanded >= limits.maxNodes) {
                result.limitReached = true;
                result.limitReason = "Max node expansions reached";
                break;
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

            if (node.depth >= limits.maxDepth) {
                continue;
            }

            // Copy before insertion: unordered_map rehash can invalidate current.
            const auto previousMove = current->second.parent;
            for (int i = 0; i < 18; ++i) {
                if (previousMove != Rubikscube::Move::stop &&
                    i / 3 == static_cast<int>(previousMove) / 3) {
                    ++redundantMovesPruned;
                    continue;
                }
                node.cube.performMove(static_cast<Rubikscube::Move>(i));
                auto existing = records.find(node.cube);
                if (existing == records.end() || existing->second.depth > node.depth + 1) {
                    int currHeuristic = this->getHerustic(node.cube);
                    Record record{node.depth + 1, static_cast<Rubikscube::Move>(i)};
                    if (existing == records.end()) records.emplace(node.cube, record);
                    else existing->second = record;
                    pq.push(Node(node.cube, node.depth + 1, currHeuristic));
                    nodesVisited++;
                    if (pq.size() > maxQueueSize) maxQueueSize = pq.size();
                }

                node.cube.invertMove(static_cast<Rubikscube::Move>(i));
            }

            if (found) break;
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
            while (guard < 100) {
                auto parent = records.find(tempCube);
                if (parent == records.end() || parent->second.parent == Rubikscube::Move::stop) break;
                Rubikscube::Move m = parent->second.parent;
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
                result.errorMessage = "Solution failed validation against initial cube state.";
            }
        } else if (!result.limitReached) {
            result.limitReached = true;
            result.limitReason = "Max depth limit reached (" + to_string(limits.maxDepth) + ")";
        }

        result.stats.push_back({"initialHeuristic", to_string(startH)});
        result.stats.push_back({"maxQueueSize", to_string(maxQueueSize)});
        result.stats.push_back({"uniqueStatesStored", to_string(records.size())});
        result.stats.push_back({"redundantMovesPruned", to_string(redundantMovesPruned)});

        return result;
    }
};

#endif
