#ifndef FILE_MANAGER
#define FILE_MANAGER

#include<iostream>
#include<vector>
#include<fstream>
#include<cstdint>
#include<algorithm>
using namespace std;

bool loadDatabase(vector<uint8_t> &database, int databaseSize , string &path) {
        ifstream file(path, ios::in | ios::binary);
        
        if (!file.is_open()) {
            return false; 
        }
         
        file.seekg(0, ios::end);
        if (file.tellg() != static_cast<std::streamoff>(databaseSize) ||
            database.size() != static_cast<size_t>(databaseSize)) return false;
        file.seekg(0, ios::beg);
        cout << "Pattern Database found! Loading from " << path << "..." << endl;
        file.read(reinterpret_cast<char*>(database.data()), databaseSize);
        if (!file || file.gcount() != databaseSize) {
            std::fill(database.begin(), database.end(), 0xFF);
            return false;
        }
        file.close();

        cout << "Database loaded successfully!" << endl;
        return true;
}

void saveDatabase(vector<uint8_t> &database , int databaseSize, string &path) {
        ofstream file(path, ios::out | ios::binary);
        if (!file) {
            cout << "Error: Could not open file at " << path << endl;
            return;
        }

        file.write(reinterpret_cast<const char*>(database.data()), databaseSize);
        file.close();
        cout << "Pattern Database successfully saved to: " << path << endl;
    }

#endif