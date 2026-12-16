cmake_minimum_required(VERSION 3.28)

# Maui's chess sidecar, built against an installed Eta 0.4 release and its SDK:
#
#   cmake -S native/chess -B native/chess/build -G Ninja -DCMAKE_BUILD_TYPE=Release ^
#     -DCMAKE_PREFIX_PATH=<eta install> -DCMAKE_TOOLCHAIN_FILE=<vcpkg>/scripts/buildsystems/vcpkg.cmake
#   cmake --build native/chess/build
#
# The library goes to libs/<arch>/ and its SHA-256 into eta.toml. Run
# `eta update` in the repository root afterwards, so eta.lock has it too.
project(maui_chess LANGUAGES CXX)

set(CMAKE_CXX_STANDARD 23)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(CMAKE_CXX_SCAN_FOR_MODULES OFF)

# Boost's own package, not CMake's old FindBoost.
if(POLICY CMP0167)
    cmake_policy(SET CMP0167 NEW)
endif()

# A sidecar must run on the Eta minor version it was built with.
find_package(Eta 0.4 REQUIRED)
find_package(Boost 1.88 REQUIRED)

add_library(maui_chess MODULE src/native/chess_sidecar.cpp)
target_compile_definitions(maui_chess PRIVATE ETA_NATIVE_EXPORT_SYMBOLS=1)
target_include_directories(maui_chess SYSTEM PRIVATE third_party/chess-library ${Boost_INCLUDE_DIRS})
target_link_libraries(maui_chess PRIVATE Eta::core)

if(CMAKE_SYSTEM_PROCESSOR MATCHES "aarch64|arm64|ARM64")
    set(_arch arm64)
else()
    set(_arch amd64)
endif()
set(_libs "${CMAKE_CURRENT_SOURCE_DIR}/libs/${_arch}")
set_target_properties(maui_chess PROPERTIES
    LIBRARY_OUTPUT_DIRECTORY "${_libs}"
    LIBRARY_OUTPUT_DIRECTORY_RELEASE "${_libs}"
    RUNTIME_OUTPUT_DIRECTORY "${_libs}"
    RUNTIME_OUTPUT_DIRECTORY_RELEASE "${_libs}")

add_custom_command(TARGET maui_chess POST_BUILD
    COMMAND ${CMAKE_COMMAND}
        -DMANIFEST=${CMAKE_CURRENT_SOURCE_DIR}/eta.toml
        -DLIBRARY=$<TARGET_FILE:maui_chess>
        -DTRIPLE=${ETA_HOST_TRIPLE}
        -P ${CMAKE_CURRENT_SOURCE_DIR}/cmake/WriteSha256.cmake
    VERBATIM)
