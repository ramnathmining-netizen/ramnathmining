from ultralytics import YOLO

model = YOLO(r"F:\minin_ai_system\ai_services\material_detection\runs\detect\train5\weights\best.pt")
print(model.names)