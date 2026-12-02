cmake_minimum_required(VERSION 3.10)

project(RubiksCubeSolver)

set(CMAKE_CXX_STANDARD 17)
set(CMAKE_CXX_STANDARD_REQUIRED True)

set(THREADS_PREFER_PTHREAD_FLAG ON)
find_package(Threads REQUIRED)

add_executable(solver 
    main.cpp
    Models/Rubikscube.cpp
)

target_link_libraries(solver PRIVATE Threads::Threads)

option(CUBEMIND_REQUIRE_64BIT "Require a 64-bit native engine" ON)
if(CUBEMIND_REQUIRE_64BIT AND NOT CMAKE_SIZEOF_VOID_P EQUAL 8)
    message(FATAL_ERROR "CubeMind requires a 64-bit compiler toolchain. Select x64 or x86_64.")
endif()

add_executable(solver_engine solver_engine.cpp Models/Rubikscube.cpp)
target_link_libraries(solver_engine PRIVATE Threads::Threads)
if(WIN32)
    target_link_libraries(solver_engine PRIVATE psapi)
endif()
set_target_properties(solver_engine PROPERTIES
    RUNTIME_OUTPUT_DIRECTORY "${CMAKE_CURRENT_SOURCE_DIR}"
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${CMAKE_CURRENT_SOURCE_DIR}"
    RUNTIME_OUTPUT_DIRECTORY_DEBUG "${CMAKE_CURRENT_SOURCE_DIR}"
)
