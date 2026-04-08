
/*  Working Relay Code */
/*
#include <ESP8266WiFi.h>
#include <ESP8266HTTPClient.h>

#define IR_SENSOR D5
#define RELAY D1

const char* ssid = "Dr. Neha Dalwadi";
const char* password = "devam1508";

/* Backend server */
/*String backend_url = "http://127.0.0.1:8000/anpr/trigger-scan";

bool vehicleDetected = false;

void setup()
{
  Serial.begin(115200);

  pinMode(IR_SENSOR, INPUT);
  pinMode(RELAY, OUTPUT);

  digitalWrite(RELAY, HIGH);

  WiFi.begin(ssid, password);

  Serial.print("Connecting WiFi");

  while (WiFi.status() != WL_CONNECTED)
  {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("WiFi Connected");
  Serial.println(WiFi.localIP());
}

void loop()
{
  int sensorValue = digitalRead(IR_SENSOR);

  if(sensorValue == LOW && vehicleDetected == false)
  {
    Serial.println("Vehicle detected!");

    vehicleDetected = true;

    triggerANPR();

    delay(5000);   // avoid multiple triggers
  }

  if(sensorValue == HIGH)
  {
    vehicleDetected = false;
  }
}

void triggerANPR()
{
  if(WiFi.status()== WL_CONNECTED)
  {
    WiFiClient client;
    HTTPClient http;

    http.begin(client, backend_url);

    int httpCode = http.POST("");

    if(httpCode > 0)
    {
      Serial.println("ANPR Trigger Sent");
    }
    else
    {
      Serial.println("ANPR Trigger Failed");
    }

    http.end();
  }
}
*/

 
 #include <ESP8266WiFi.h>
#include <ESP8266WebServer.h>

#define RELAY 5  //D1
#define IR_SENSOR 14   //D5

const char* ssid = "Ramnath";
const char* password = "ramnath@123";

ESP8266WebServer server(80);

void openBarrier()
{
  Serial.println("Barrier OPEN command received");

  digitalWrite(RELAY, LOW);   // Activate relay
  delay(1000);                // 1 second pulse
  digitalWrite(RELAY, HIGH);  // Release relay

  server.send(200, "text/plain", "Barrier Triggered");
}

void setup()
{
  Serial.begin(115200);
 pinMode(IR_SENSOR, INPUT);
  pinMode(RELAY, OUTPUT);
  digitalWrite(RELAY, HIGH); // Relay OFF

  WiFi.begin(ssid, password);

  Serial.print("Connecting to WiFi");

  while (WiFi.status() != WL_CONNECTED)
  {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("WiFi Connected");
  Serial.print("NodeMCU IP Address: ");
  Serial.println(WiFi.localIP());

  server.on("/barrier/open", openBarrier);

  server.begin();

  Serial.println("Server Started");
}

void loop()
{
  server.handleClient();
}

/*========================================================================*/

/*

#define IR_SENSOR 14
#define RELAY 5

void setup()
{
  pinMode(IR_SENSOR, INPUT);
  pinMode(RELAY, OUTPUT);

  digitalWrite(RELAY, HIGH); 
}

void loop()
{
  int sensorValue = digitalRead(IR_SENSOR);

  if(sensorValue == LOW)
  {
    digitalWrite(RELAY, LOW); 
  }
  else
  {
    digitalWrite(RELAY, HIGH);
  }
}
*/

/*#include <ESP8266WiFi.h>

#define IR_SENSOR 14   // D5
#define RELAY 5        // D1

const char* ssid = "Dr. Neha Dalwadi";
const char* password = "devam1508";

WiFiServer server(80);

void setup()
{
  Serial.begin(115200);

  pinMode(IR_SENSOR, INPUT);
  pinMode(RELAY, OUTPUT);

  digitalWrite(RELAY, HIGH);

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED)
  {
    delay(500);
    Serial.print(".");
  }

  Serial.println("");
  Serial.println("WiFi connected");
  Serial.println(WiFi.localIP());

  server.begin();
}

void loop()
{
  int sensor = digitalRead(IR_SENSOR);
Serial.println(sensor);
  delay(500);
  if(sensor == LOW)
  {
    digitalWrite(RELAY, LOW);
  }
  else
  {
    digitalWrite(RELAY, HIGH);
  }

  WiFiClient client = server.available();

  if (!client)
    return;

  while(!client.available())
    delay(1);

  String request = client.readStringUntil('\r');
  client.flush();

  String gateStatus;

  if(sensor == LOW)
    gateStatus = "Vehicle Detected - Gate OPEN";
  else
    gateStatus = "No Vehicle - Gate CLOSED";

  client.println("HTTP/1.1 200 OK");
  client.println("Content-Type: text/html");
  client.println("");
  client.println("<html>");
  client.println("<h1>Smart Gate Monitoring</h1>");
  client.println("<h2>");
  client.println(gateStatus);
  client.println("</h2>");
  client.println("</html>");

  delay(1);
}
*/
