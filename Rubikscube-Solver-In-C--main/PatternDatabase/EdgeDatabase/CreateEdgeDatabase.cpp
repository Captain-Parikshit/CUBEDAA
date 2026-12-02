#ifndef EDGEDATABASE
#define EDGEDATABASE

#include "../../Models/BitBoardModel.cpp"
#include "../FileManager.cpp"
#include "DecodeEdges.hpp"
#include "EncodeEdges.hpp"
#include <queue>
#include <vector>
#include <fstream>
#include <iostream>
#include <stdexcept>

class EdgeDB {
private:
    string path;
    vector<uint8_t> database;
    static constexpr int groupSize = 42577920;
    int databaseSize = groupSize / 2;
    int localIndex(int index) const {
        if (index < 0 || index >= 2 * groupSize) throw std::out_of_range("Edge rank");
        return index % groupSize;
    }
    
public:
    EdgeDB() {}

    EdgeDB(string path) {
        // Version the cache: legacy files used reversed orientation bits.
        this->path = path + ".v3";
        database.assign(databaseSize, 0xFF);
    }

    void setDistance(int index, int distance) {
        index = localIndex(index);
        if (index & 1) {
            database[index / 2] = (database[index / 2] & 15) | (distance << 4);
        } else {
            database[index / 2] = (database[index / 2] & 240) | distance;
        }
    }

    int getDistance(int index) {
        index = localIndex(index);
        if (index & 1) {
            return (database[index / 2] >> 4) & 15;
        } else {
            return database[index / 2] & 15;
        }
    }

    bool validateDatabase(int offset) {
        EdgeEncoder<BitBoardModel> encoder(offset);
        BitBoardModel cube;
        if (getDistance(encoder.getRank(cube)) != 0) return false;
        // Every one-move state has abstract distance at most one.
        for (int i=0;i<18;++i) {
            auto move=static_cast<Rubikscube::Move>(i);
            cube.performMove(move);
            int distance=getDistance(encoder.getRank(cube));
            cube.invertMove(move);
            if(distance>1) return false;
        }
        return true;
    }

    void createDatabase(int offset) {
        if (offset != 0 && offset != 6) throw std::invalid_argument("Edge group offset");
        if (loadDatabase(database, databaseSize, path) && validateDatabase(offset)) {
            return;
        }
        database.assign(databaseSize, 0xFF);

        queue<int> q;
        EdgeDecoder<BitBoardModel> decoder(offset);
        EdgeEncoder<BitBoardModel> encoder(offset);

        BitBoardModel solvedCube;
        int solvedRank = encoder.getRank(solvedCube);
        
        q.push(solvedRank);
        setDistance(solvedRank, 0);

        while (!q.empty()) {
            int node = q.front();
            q.pop();

            BitBoardModel& cube = decoder.getCurrentCube(node);
            int currDistance = getDistance(node);

            for (int i = 0; i < 18; ++i) {
                cube.performMove(static_cast<Rubikscube::Move>(i));
                
                int newRank = encoder.getRank(cube);

                if (currDistance + 1 < getDistance(newRank)) {
                    setDistance(newRank, currDistance + 1);
                    q.push(newRank);
                }

                cube.invertMove(static_cast<Rubikscube::Move>(i));
            }
        }
        if (!validateDatabase(offset)) throw std::runtime_error("Edge PDB sanity check failed");
        saveDatabase(database, databaseSize, path);
    }
};

#endif