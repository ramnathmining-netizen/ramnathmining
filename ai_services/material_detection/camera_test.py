import cv2

rtsp_url = "rtsp://admin:admin123@192.168.1.64:554/stream1"

cap = cv2.VideoCapture(rtsp_url)

if not cap.isOpened():
    print("❌ Cannot connect to camera")
    exit()

ret, frame = cap.read()

if ret:
    cv2.imwrite("test_frame.jpg", frame)
    print("✅ Frame captured successfully")
else:
    print("❌ Frame capture failed")

cap.release()
