from ultralytics import YOLO
import os

# Load your trained model
model = YOLO("runs/detect/train5/weights/best.pt")

# Paths
source_folder = "F:/minin_ai_system/ai_services/material_detection/dataset/valid/images"
annotated_folder = "F:/minin_ai_system/ai_services/material_detection/results/annotated"
cropped_folder = "F:/minin_ai_system/ai_services/material_detection/results/crops"

# Create folders if they don't exist
os.makedirs(annotated_folder, exist_ok=True)
os.makedirs(cropped_folder, exist_ok=True)

# Run predictions
results = model.predict(source=source_folder, save=True, save_dir=annotated_folder)

# Loop through each result
for r in results:
    boxes = r.boxes.xyxy.cpu().numpy()  # bounding box coordinates
    confs = r.boxes.conf.cpu().numpy()  # confidence scores
    classes = r.boxes.cls.cpu().numpy()  # class indices
    img_path = r.path  # original image path
    img_name = os.path.basename(img_path)
    
    # Read image using OpenCV
    import cv2
    img = cv2.imread(img_path)
    
    # Save cropped objects
    for i, box in enumerate(boxes):
        x1, y1, x2, y2 = map(int, box)
        crop_img = img[y1:y2, x1:x2]
        class_name = r.names[int(classes[i])]
        conf = confs[i]
        
        # Create a unique filename for each crop
        crop_name = f"{os.path.splitext(img_name)[0]}_{class_name}_{i}.jpg"
        cv2.imwrite(os.path.join(cropped_folder, crop_name), crop_img)
        
        # Optional: print info
        print(f"Saved crop: {crop_name}, Class: {class_name}, Confidence: {conf:.2f}")

print("All annotated images and cropped objects saved!")
