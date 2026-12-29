"""Try every print file lying on each of its six sides and report support need, height and grip on the bed.
Needs numpy. The files as supplied are the row marked *."""
import glob, os, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
def load(p):
    b = open(p, "rb").read(); n = int.from_bytes(b[80:84], "little")
    return np.frombuffer(b, dtype=np.dtype([("n", "<3f4"), ("v", "<9f4"), ("a", "<u2")]), count=n, offset=84)["v"].reshape(-1, 3, 3).astype(float)
R = {"as supplied *": np.eye(3), "upside down": np.diag([1, -1, -1.]), "on its front": np.array([[1, 0, 0], [0, 0, 1], [0, -1, 0.]]), "on its back": np.array([[1, 0, 0], [0, 0, -1], [0, 1, 0.]]),
     "on its left": np.array([[0, 0, -1], [0, 1, 0], [1, 0, 0.]]), "on its right": np.array([[0, 0, 1], [0, 1, 0], [-1, 0, 0.]])}
print(f"{'part':24}{'orientation':16}{'support area':>13}{'height':>8}{'bed contact':>13}  fits 240 mm bed")
for f in sorted(glob.glob(os.path.join(here, "..", "print", "*.stl"))):
    T0 = load(f); name = os.path.basename(f)[:-4]
    if "fit_test" in name or "gauge" in name or "spacer" in name: continue
    for o, M in R.items():
        T = T0 @ M.T; N = np.cross(T[:, 1] - T[:, 0], T[:, 2] - T[:, 0]); A = np.linalg.norm(N, axis=1) / 2; nz = N[:, 2] / np.maximum(2 * A, 1e-12)
        lo, hi = T.reshape(-1, 3).min(0), T.reshape(-1, 3).max(0); zc = T[:, :, 2].mean(1); low = zc < lo[2] + .05
        sup = (A * -nz)[(nz < -.75) & ~low].sum() / 100; bed = A[(nz < -.98) & low].sum() / 100; w, d, h = hi - lo
        flat = min(max(abs(x * np.cos(a)) + abs(y * np.sin(a)) for x, y in ((w, d), (d, w))) for a in np.radians(range(0, 46, 5)))
        print(f"{name:24}{o:16}{sup:9.1f} cm2{h:6.0f} mm{bed:9.1f} cm2  {'yes' if flat <= 240 and h <= 240 else 'NO'}")
