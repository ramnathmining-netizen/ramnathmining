import sys
print("Executable:", sys.executable)
print("Path:", sys.path)
try:
    import fpdf
    from fpdf import FPDF
    print("fpdf loaded from:", fpdf.__file__)
except Exception as e:
    print("Error:", repr(e))
