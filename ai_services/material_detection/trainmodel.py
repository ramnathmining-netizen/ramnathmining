from ultralytics import YOLO

def start_training():
    # Load the base model
    model = YOLO('yolov8n.pt') 

    # Explicitly tell YOLO to use the CPU
    model.train(
        data='soil_dataset/data.yaml',
        epochs=50,
        imgsz=640,
        project='runs/detect',
        name='soil_model',
        device='cpu'  # Changed from 0 to 'cpu'
    )

if __name__ == "__main__":
    start_training()