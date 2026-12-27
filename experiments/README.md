# Offline surface methods

Run `npm run build` before `node verification/heat.mjs`. Run `python experiments/vector_heat.py` in a separate environment with NumPy and SciPy. Neither experiment ships in the core. Both use analytic references to distinguish approximation error from motion or controller error.

The [scalar heat study](../acceptance/geometric/heat.json) uses a triangulated cylinder patch, lumped mass and piecewise linear gradients. A distant gradient loses direction at small diffusion time. Failure is recorded alongside the full parameter sweep. Edge graph paths remain useful as conservative upper bounds.

The [vector study](../acceptance/geometric/vector-heat.json) solves (M + t L)u = δ on a subdivided octahedral sphere. M is the lumped mass matrix. L uses cotangent stiffness and a unit complex phase for each edge, formed by transporting the neighbour's basis by the shortest normal rotation. The experiment uses exact normals and geodesic transport on the smooth sphere as a reference. A second solve changes every tangent basis by a random angle. The recovered 3D directions must agree. The check does not require any gauge to be globally smooth.

Time is a multiple of squared mean edge length. In the 1,026 vertex, 16× case, 787 test directions within 120 degrees of the pole had 0.017° mean angular error versus 32.698° for projecting a single ambient vector. Exclude degenerate projections from both averages. The antipode has no unique shortest path. Signal below 10⁻¹³ of the maximum is unresolved. The 147,508 sparse bytes count the matrix storage only. Reported solve times exclude assembly, include factorization and depend on this CPU.

Accurate normals, a regular domain and a single source are strong assumptions. This result does not qualify estimated normals, cut loci, moving surfaces or variable topology. For fixed-step traversal the SDK rotates locally over hinges. For the algorithmic background see the [Vector Heat Method](https://www.cs.cmu.edu/~kmcrane/Projects/VectorHeatMethod/).

球面实验采用精确法线，以解析大圆移动为真值。对跖点与过弱信号保持未知。二次求解随机旋转各个切平面基底，检查空间方向不随局部坐标选择改变。该实验与标量热方法均为离线参考，未替代实时逐边移动。
