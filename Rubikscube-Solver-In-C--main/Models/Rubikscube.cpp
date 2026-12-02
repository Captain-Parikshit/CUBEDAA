#include "Rubikscube.hpp"
#include <vector>
#include <random>
#include <chrono>

#if __cplusplus < 201703L
constexpr char Rubikscube::Face[6];
constexpr int Rubikscube::cornerMap[8][3][3];
constexpr int Rubikscube::cornerOrientations[8][3][3];
constexpr int Rubikscube::edgeMap[12][2][3];
constexpr int Rubikscube::edgeOrientation[12][2][2];
#endif

void Rubikscube::printPartial(int face){
    for(int row = 0; row < 3; ++row){

            for(int temp = 0; temp < 3; ++temp){
                cout << "  ";
            }
            
            cout << " ";

            for(int color = 0; color < 3; ++color){
                cout << getColor(face,row,color) << " ";
            }

            cout << endl;
    }
    cout << endl;
}

void Rubikscube::print() {

       printPartial(0);
        
        for(int row = 0; row < 3; ++row){
            for(int face = 1; face <= 4; ++face){
                for(int col = 0; col < 3; ++col){
                    cout << getColor(face , row , col) << " ";
                }
                cout << " ";
            }
            cout << endl;
        }
        
        cout << endl;
        printPartial(5);

        cout << endl;
}

bool Rubikscube::isSolved(){
    for(int i = 0; i < 6; ++i){
        for(int j = 0; j < 3; ++j){
            for(int k = 0; k < 3; ++k){
                if(getColor(i , j , k) != Face[i]){
                    return false;
                }
            }
        }
    }
    return true;
}

int Rubikscube::getNumber(char color){
    switch (color)
    {
        case 'W':
            return 0;
        case 'G' :
            return 1;
        case 'R' :
            return 2;
        case 'B' :
            return 3;
        case 'O' :
            return 4;
        case 'Y' :
            return 5;
        default:
            return -1;
    }
}

string Rubikscube::getMove(int num){
    switch (static_cast<Move>(num))
    {
        case Move::U: return "U";
        case Move::UPRIME: return "U'";
        case Move::U2: return "U2";
        case Move::D: return "D";
        case Move::DPRIME: return "D'";
        case Move::D2: return "D2";
        case Move::L: return "L";
        case Move::LPRIME: return "L'";
        case Move::L2: return "L2";
        case Move::R: return "R";
        case Move::RPRIME: return "R'";
        case Move::R2: return "R2";
        case Move::F: return "F";
        case Move::FPRIME: return "F'";
        case Move::F2: return "F2";
        case Move::B: return "B";
        case Move::BPRIME: return "B'";
        case Move::B2: return "B2";
        default: return "";
    }
}

bool Rubikscube::parseMove(const string& token, Move& outMove) {
    if (token == "U")  { outMove = Move::U; return true; }
    if (token == "U'") { outMove = Move::UPRIME; return true; }
    if (token == "U2") { outMove = Move::U2; return true; }
    if (token == "D")  { outMove = Move::D; return true; }
    if (token == "D'") { outMove = Move::DPRIME; return true; }
    if (token == "D2") { outMove = Move::D2; return true; }
    if (token == "L")  { outMove = Move::L; return true; }
    if (token == "L'") { outMove = Move::LPRIME; return true; }
    if (token == "L2") { outMove = Move::L2; return true; }
    if (token == "R")  { outMove = Move::R; return true; }
    if (token == "R'") { outMove = Move::RPRIME; return true; }
    if (token == "R2") { outMove = Move::R2; return true; }
    if (token == "F")  { outMove = Move::F; return true; }
    if (token == "F'") { outMove = Move::FPRIME; return true; }
    if (token == "F2") { outMove = Move::F2; return true; }
    if (token == "B")  { outMove = Move::B; return true; }
    if (token == "B'") { outMove = Move::BPRIME; return true; }
    if (token == "B2") { outMove = Move::B2; return true; }
    return false;
}

bool Rubikscube::validateCubeState(string& err) {
    int colorCounts[6] = {0, 0, 0, 0, 0, 0};
    for (int f = 0; f < 6; ++f) {
        if (getColor(f, 1, 1) != Face[f]) {
            err = "Center sticker mismatch on face " + to_string(f);
            return false;
        }
        for (int r = 0; r < 3; ++r) {
            for (int c = 0; c < 3; ++c) {
                int num = getNumber(getColor(f, r, c));
                if (num < 0 || num > 5) {
                    err = "Invalid color sticker detected.";
                    return false;
                }
                colorCounts[num]++;
            }
        }
    }
    for (int i = 0; i < 6; ++i) {
        if (colorCounts[i] != 9) {
            err = "Each color must appear exactly 9 times.";
            return false;
        }
    }

    // Validate corners: 8 unique corners, valid orientations, twist sum % 3 == 0
    vector<int> cPerm(8, -1);
    vector<bool> cSeen(8, false);
    int twistSum = 0;
    for (int i = 0; i < 8; ++i) {
        int mask = 0;
        int corner[3];
        for (int j = 0; j < 3; ++j) {
            const int* coords = cornerMap[i][j];
            int num = getNumber(getColor(coords[0], coords[1], coords[2]));
            mask |= (1 << num);
            corner[j] = num;
        }
        int cornerNum = -1;
        for (int j = 0; j < 8; ++j) {
            if (cornerNo[j] == mask) { cornerNum = j; break; }
        }
        if (cornerNum < 0 || cSeen[cornerNum]) {
            err = "Invalid or duplicate corner cubie.";
            return false;
        }
        cSeen[cornerNum] = true;
        cPerm[i] = cornerNum;

        int ori = -1;
        for (int j = 0; j < 3; ++j) {
            if (cornerOrientations[cornerNum][j][0] == corner[0] &&
                cornerOrientations[cornerNum][j][1] == corner[1] &&
                cornerOrientations[cornerNum][j][2] == corner[2]) {
                ori = j;
                break;
            }
        }
        if (ori < 0) {
            err = "Invalid corner sticker orientation.";
            return false;
        }
        twistSum += ori;
    }
    if (twistSum % 3 != 0) {
        err = "Unsolvable cube: corner twist parity error.";
        return false;
    }

    // Validate edges: 12 unique edges, valid orientations, flip sum % 2 == 0
    vector<int> ePerm(12, -1);
    vector<bool> eSeen(12, false);
    int flipSum = 0;
    for (int i = 0; i < 12; ++i) {
        int mask = 0;
        int colors[2];
        for (int j = 0; j < 2; ++j) {
            const int* coords = edgeMap[i][j];
            int num = getNumber(getColor(coords[0], coords[1], coords[2]));
            mask |= (1 << num);
            colors[j] = num;
        }
        int edgeIdx = -1;
        for (int j = 0; j < 12; ++j) {
            if (edgeNo[j] == mask) { edgeIdx = j; break; }
        }
        if (edgeIdx < 0 || eSeen[edgeIdx]) {
            err = "Invalid or duplicate edge cubie.";
            return false;
        }
        eSeen[edgeIdx] = true;
        ePerm[i] = edgeIdx;

        int ori = -1;
        for (int j = 0; j < 2; ++j) {
            if (edgeOrientation[edgeIdx][j][0] == colors[0] &&
                edgeOrientation[edgeIdx][j][1] == colors[1]) {
                ori = j;
                break;
            }
        }
        if (ori < 0) {
            err = "Invalid edge sticker orientation.";
            return false;
        }
        flipSum += ori;
    }
    if (flipSum % 2 != 0) {
        err = "Unsolvable cube: edge flip parity error.";
        return false;
    }

    // Permutation parity check
    int cInv = 0;
    for (int i = 0; i < 8; ++i)
        for (int j = i + 1; j < 8; ++j)
            if (cPerm[i] > cPerm[j]) cInv++;
    int eInv = 0;
    for (int i = 0; i < 12; ++i)
        for (int j = i + 1; j < 12; ++j)
            if (ePerm[i] > ePerm[j]) eInv++;

    if ((cInv + eInv) % 2 != 0) {
        err = "Unsolvable cube: permutation parity error.";
        return false;
    }

    return true;
}

void Rubikscube::performMove(Move move){
      switch (move)
      {
        case Move::U : 
            this->U();
            break;
        case Move::U2 : 
            this->U2();
            break;
        case Move::UPRIME : 
            this->Uprime();
            break;
        case Move::L : 
            this->L();
            break;
        case Move::L2 : 
            this->L2();
            break;
        case Move::LPRIME : 
            this->Lprime();
            break;
        case Move::F : 
            this->F();
            break;
        case Move::F2 : 
            this->F2();
            break;
        case Move::FPRIME : 
            this->Fprime();
            break;
        case Move::R : 
            this->R();
            break;
        case Move::R2 : 
            this->R2();
            break;
        case Move::RPRIME : 
            this->Rprime();
            break;
        case Move::B : 
            this->B();
            break;
        case Move::B2 : 
            this->B2();
            break;
        case Move::BPRIME : 
            this->Bprime();
            break;
        case Move::D : 
            this->D();
            break;
        case Move::D2 : 
            this->D2();
            break;
        case Move::DPRIME : 
            this->Dprime();
            break;
      }
}

void Rubikscube::invertMove(Move move){
      switch (move)
      {
        case Move::U : 
            this->Uprime();
            break;
        case Move::U2 : 
            this->U2();
            break;
        case Move::UPRIME : 
            this->U();
            break;
        case Move::L : 
            this->Lprime();
            break;
        case Move::L2 : 
            this->L2();
            break;
        case Move::LPRIME : 
            this->L();
            break;
        case Move::F : 
            this->Fprime();
            break;
        case Move::F2 : 
            this->F2();
            break;
        case Move::FPRIME : 
            this->F();
            break;
        case Move::R : 
            this->Rprime();
            break;
        case Move::R2 : 
            this->R2();
            break;
        case Move::RPRIME : 
            this->R();
            break;
        case Move::B : 
            this->Bprime();
            break;
        case Move::B2 : 
            this->B2();
            break;
        case Move::BPRIME : 
            this->B();
            break;
        case Move::D : 
            this->Dprime();
            break;
        case Move::D2 : 
            this->D2();
            break;
        case Move::DPRIME : 
            this->D();
            break;
      }
}


void Rubikscube::scrambleCube(int num) {
    mt19937 rng(chrono::steady_clock::now().time_since_epoch().count());
    
    int prevFace = -1; 
    int movesApplied = 0;
    
    while(movesApplied < num) {
        int randomMove = rng() % 18;
        int currentFace = randomMove / 3;
        
        if(currentFace != prevFace) {
            this->performMove(static_cast<Rubikscube::Move>(randomMove));
            prevFace = currentFace;
            movesApplied++;
        }
    }
}

 pair<vector<int>,vector<int>>& Rubikscube::getCornerPermutationAndOrientation() {
        res.first.clear();
        res.second.clear();

        for(int i = 0; i < 8; ++i) {
            int mask = 0;
            vector<int> corner;
            
            for(int j = 0; j < 3; ++j) {
                const int* coordinates = cornerMap[i][j]; 
                
                char color = this->getColor(coordinates[0], coordinates[1], coordinates[2]);
                int num = this->getNumber(color);
                
                mask = mask | (1 << num);
                corner.push_back(num);
            }
            
            int cornerNum = -1;
            for(int j = 0; j < 8; ++j) {
                if(cornerNo[j] == mask) {
                    cornerNum = j;
                    break;
                }
            }
            res.first.push_back(cornerNum);
            
            for(int j = 0; j < 3; ++j) {
                bool flag = true; 
                for(int k = 0; k < 3; ++k) {
                    if(cornerOrientations[cornerNum][j][k] != corner[k]) {
                        flag = false;
                        break;
                    }
                }
                if(flag) {
                    res.second.push_back(j);
                    break;
                }
            }
        }
         
        return res;
}

pair<vector<int>,vector<int>>& Rubikscube::getEdgePermutationAndOrientation(){
     res.first.clear();
     res.second.clear();

     for(int edge = 0; edge < 12; ++edge){
         int mask=0;

         vector<int> colors;
         for(int i = 0; i < 2; ++i){
            const int* coordinates = edgeMap[edge][i];
            char color = this -> getColor(coordinates[0],coordinates[1],coordinates[2]);
            int num = this -> getNumber(color);
            colors.push_back(num);
            mask = mask | (1 << num);
         }

         int idx;
         for(int i = 0; i < 12; ++i){
            if(mask == Rubikscube::edgeNo[i]){
                idx=i;
                break;
            }
         }

         res.first.push_back(idx);

         for(int i = 0; i < 2; ++i){
            bool flag = true;
            for(int j = 0; j < 2; ++j){
                if(Rubikscube::edgeOrientation[idx][i][j] != colors[j]){
                    flag = false;
                    break;
                }
            }
            if(flag){
                res.second.push_back(i);
                break;
            }
         }
     }

     return res;    
}