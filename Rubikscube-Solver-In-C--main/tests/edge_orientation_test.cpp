#include <vector>
#include <utility>
#include <cassert>
using namespace std;
#include "../PatternDatabase/EdgeDatabase/EncodeEdges.hpp"
#include "../PatternDatabase/EdgeDatabase/DecodeEdges.hpp"
struct Dummy {};
int main(){
 for(int offset : {0,6}){
  EdgeEncoder<Dummy> encoder(offset);
  EdgeDecoder<Dummy> decoder(offset);
  for(int p : {0,1,12345,665279}){
   for(int bits=0;bits<64;++bits){
    int rank=p*64+bits+(offset?42577920:0);
    auto perm=decoder.getPermutation(rank);
    auto ori=decoder.getOrientation(rank,perm);
    assert(encoder.getPermutationRank(perm)==p);
    assert(encoder.getOrientationRank(perm,ori)==bits);
   }
  }
 }
}
