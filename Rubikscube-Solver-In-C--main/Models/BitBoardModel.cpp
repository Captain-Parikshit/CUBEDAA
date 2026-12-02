#ifndef BITBOARDMODEL_CPP
#define BITBOARDMODEL_CPP

#include "Rubikscube.hpp"
#include <cstdint>

class BitBoardModel : public Rubikscube {
private:
    uint64_t cube[6];
public:
    BitBoardModel() {
        for (int i = 0; i < 6; ++i) {
            cube[i] = 0; 
            for (int j = i; j < 64; j += 8) {
                this->cube[i] |= (1ULL << j);
            }
        }
    }

    int getNo(int num){
        return (num < 4) ? num : --num; 
    }

    char getColor(int face, int row, int col) const override {
        int cells = (row * 3) + col;
        if (cells == 4) return Face[face];
        if (cells > 4) --cells;
        
        uint64_t b = (this->cube[face] >> (cells * 8)) & 0xFFULL;
        return Face[__builtin_ctzll(b)];
    }

    uint64_t getMask(uint64_t num, int no) {
        return (num >> (no * 8)) & 0xFFULL;
    }

    void setMask(uint64_t &num, uint64_t mask, int no) {
        num &= (~(0xFFULL << (no*8)));
        num |= (mask << (no * 8));
    }

    void rotateFace(int face) override {
        uint64_t temp = this->cube[face];
        this->cube[face] = 0; 

        setMask(cube[face], getMask(temp, 0), 2);
        setMask(cube[face], getMask(temp, 1), 4); 
        setMask(cube[face], getMask(temp, 2), 7);
        setMask(cube[face], getMask(temp, 3), 1);
        setMask(cube[face], getMask(temp, 4), 6);
        setMask(cube[face], getMask(temp, 5), 0);
        setMask(cube[face], getMask(temp, 6), 3);
        setMask(cube[face], getMask(temp, 7), 5); 
    }


     void L() override {
         this -> rotateFace(1);
         uint64_t temp = 0;

         for(int i = 0; i < 3; ++i){
             setMask(temp,getMask(cube[0],getNo(3*i)),i);
         }
         for(int i = 2; i >= 0; --i){
            setMask(cube[0],getMask(cube[4],getNo(3*i+2)),getNo(abs(i-2)*3));
         }
         for(int i = 0;i < 3; ++i){
             setMask(cube[4],getMask(cube[5],getNo(3*abs(i-2))),getNo(3*i+2));
         }
         for(int i = 0;i < 3; ++i){
            setMask(cube[5],getMask(cube[2],getNo(3*i)),getNo(3*i));
         }
         for(int i = 0;i < 3; ++i){
            setMask(cube[2],getMask(temp,i),getNo(3*i));
         }
     }

     void L2() override {
        this->L();
        this->L();
     }

     void Lprime() override {
        this -> L2();
        this -> L();
     }

     void U() override {
         uint64_t temp = 0;
         this -> rotateFace(0);

         for(int i = 0; i < 3; ++i){
             setMask(temp,getMask(cube[4],getNo(i)),i);
         }
         for(int i = 0; i < 3; ++i){
            setMask(cube[4],getMask(cube[1],getNo(i)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[1],getMask(cube[2],getNo(i)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[2],getMask(cube[3],getNo(i)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[3],getMask(temp,getNo(i)),getNo(i));
         }
     }

     void U2() override {
        this->U();
        this->U();
     }

     void Uprime() override {
        this -> U2();
        this -> U();
     }

     void F() override {
         uint64_t temp = 0;
         this -> rotateFace(2);

         for(int i = 0; i < 3; ++i){
             setMask(temp,getMask(cube[0],getNo(6+i)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
            setMask(cube[0],getMask(cube[1],getNo(3*abs(2-i)+2)),getNo(6+i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[1],getMask(cube[5],getNo(i)),getNo(3*i + 2));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[5],getMask(cube[3],getNo(3*abs(2-i))),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[3],getMask(temp,getNo(i)),getNo(3*i));
         }
     }

     void F2() override {
        this->F();
        this->F();
     }

     void Fprime() override {
        this -> F2();
        this -> F();
     }

     void R() override {
         uint64_t temp = 0;
         this -> rotateFace(3);

         for(int i = 0; i < 3; ++i){
             setMask(temp,getMask(cube[0],getNo(3*i + 2)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[0],getMask(cube[2],getNo(3*i + 2)),getNo(3*i + 2));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[2],getMask(cube[5],getNo(3*i + 2)),getNo(3*i + 2));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[5],getMask(cube[4],getNo(3*abs(2-i))),getNo(3*i+2));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[4],getMask(temp,getNo(i)),getNo(3*abs(2-i)));
         }
     }

     void R2() override {
        this->R();
        this->R();
     }

     void Rprime() override {
        this -> R2();
        this -> R();
     }

     void B() override {
         uint64_t temp = 0;
         this -> rotateFace(4);

         for(int i = 0; i < 3; ++i){
             setMask(temp,getMask(cube[0],getNo(i)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
            setMask(cube[0],getMask(cube[3],getNo(3*i+2)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[3],getMask(cube[5],getNo(6+abs(2-i))),getNo(3*i+2));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[5],getMask(cube[1],getNo(3*i)),getNo(6+i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[1],getMask(temp,getNo(i)),getNo(3*abs(2-i)));
         }
     }

     void B2() override {
        this->B();
        this->B();
     }

     void Bprime() override {
        this -> B2();
        this -> B();
     }


     void D() override {
         uint64_t temp = 0;
         this -> rotateFace(5);

         for(int i = 0; i < 3; ++i){
             setMask(temp,getMask(cube[2],getNo(6+i)),getNo(i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[2],getMask(cube[1],getNo(6+i)),getNo(6+i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[1],getMask(cube[4],getNo(6+i)),getNo(6+i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[4],getMask(cube[3],getNo(6+i)),getNo(6+i));
         }
         for(int i = 0; i < 3; ++i){
             setMask(cube[3],getMask(temp,getNo(i)),getNo(6+i));
         }
     }

     void D2() override {
        this->D();
        this->D();
     }

     void Dprime() override {
        this -> D2();
        this -> D();
     }

    void setCorner(int cornerNo, int actualCorner, int orientation) override {
        const int* color = cornerOrientations[actualCorner][orientation];
        for (int i = 0; i < 3; ++i) {
            int faceIdx = cornerMap[cornerNo][i][0];
            int row     = cornerMap[cornerNo][i][1];
            int col     = cornerMap[cornerNo][i][2];

            uint64_t colorMask = 1ULL << color[i];
            int stickerPos = getNo(row * 3 + col);
            setMask(this->cube[faceIdx], colorMask, stickerPos);
        }
    }

    void setEdge(int edgeNo , int actualEdgeNo , int orientation) override {
        const int* color = Rubikscube::edgeOrientation[actualEdgeNo][orientation];
        for(int i = 0; i < 2; ++i){
            int faceIdx = edgeMap[edgeNo][i][0];
            int row     = edgeMap[edgeNo][i][1];
            int col     = edgeMap[edgeNo][i][2];

            uint64_t colorMask = 1ULL << color[i];
            int stickerPos = getNo(row * 3 + col);
            setMask(this->cube[faceIdx], colorMask, stickerPos);
        }
    }
     
     bool operator==(const BitBoardModel& other) const {
        for (int i = 0; i < 6; ++i) {
            if (this->cube[i] != other.cube[i]) {
                return false;
            }
        }
        return true;
    }

    uint64_t fastHash() const {
        // Order-sensitive word mixing followed by a 64-bit avalanche.
        uint64_t h = 0x9e3779b97f4a7c15ULL;
        for (int i = 0; i < 6; ++i) {
            h ^= cube[i];
            h = (h << 27) | (h >> 37);
            h *= 0x9e3779b185ebca87ULL;
        }
        h ^= h >> 30;
        h *= 0xbf58476d1ce4e5b9ULL;
        h ^= h >> 27;
        h *= 0x94d049bb133111ebULL;
        return h ^ (h >> 31);
    }

    string toStateString() const {
        string s;
        s.reserve(54);
        for (int f = 0; f < 6; ++f) {
            for (int r = 0; r < 3; ++r) {
                for (int c = 0; c < 3; ++c) {
                    s.push_back(getColor(f, r, c));
                }
            }
        }
        return s;
    }

    bool fromStateString(const string& state, string& err) {
        if (state.size() != 54) {
            err = "State string must be exactly 54 characters.";
            return false;
        }
        int counts[6] = {0, 0, 0, 0, 0, 0};
        for (int f = 0; f < 6; ++f) {
            char center = state[f * 9 + 4];
            if (center != Face[f]) {
                err = "Center sticker mismatch on face " + to_string(f) + ": expected " + string(1, Face[f]) + ", got " + string(1, center);
                return false;
            }
        }
        uint64_t nextCube[6] = {0, 0, 0, 0, 0, 0};
        for (int f = 0; f < 6; ++f) {
            for (int r = 0; r < 3; ++r) {
                for (int c = 0; c < 3; ++c) {
                    char ch = state[f * 9 + r * 3 + c];
                    int colorIdx = getNumber(ch);
                    if (colorIdx < 0 || colorIdx > 5) {
                        err = "Invalid sticker color character: " + string(1, ch);
                        return false;
                    }
                    counts[colorIdx]++;
                    int cells = r * 3 + c;
                    if (cells != 4) {
                        int stickerPos = (cells > 4) ? cells - 1 : cells;
                        setMask(nextCube[f], 1ULL << colorIdx, stickerPos);
                    }
                }
            }
        }
        for (int i = 0; i < 6; ++i) {
            if (counts[i] != 9) {
                err = "Invalid color count for " + string(1, Face[i]) + ": expected 9, got " + to_string(counts[i]);
                return false;
            }
        }
        for (int f = 0; f < 6; ++f) {
            this->cube[f] = nextCube[f];
        }
        return true;
    }
};

#endif