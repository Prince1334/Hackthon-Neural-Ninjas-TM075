import requests
import json

# Test the chatbot API with JSON formatted input
url = "http://localhost:5000/chat"

# Send input in the format: {"disease": "Influenza"}
input_message = json.dumps({"disease": "Influenza"})
payload = {"message": input_message}
headers = {"Content-Type": "application/json"}

print("🧪 Testing Chatbot API...")
print(f"📤 Sending input:")
print(f"   {input_message}")
print("-" * 50)

try:
    response = requests.post(url, json=payload, headers=headers, timeout=60)
    
    print(f"✅ Status Code: {response.status_code}")
    print("-" * 50)
    
    if response.status_code == 200:
        data = response.json()
        
        # Save full response to file
        with open('test_output.json', 'w', encoding='utf-8') as f:
            json.dump(data, f, indent=2, ensure_ascii=False)
        
        print("📥 Response received!")
        print("\n🤖 Raw Response:")
        print(data.get('response', 'No response'))
        
        print("\n📊 Classified Data:")
        classified = data.get('classified', {}).get('classified', {})
        
        if classified:
            for category, items in classified.items():
                print(f"\n  ✓ {category.upper()}:")
                for key, value in items.items():
                    print(f"    - {key}: {value[:100]}..." if len(str(value)) > 100 else f"    - {key}: {value}")
        else:
            print("  No classified data found")
        
        print("\n✅ Full response saved to test_output.json")
    else:
        print(f"❌ Error: {response.status_code}")
        print(response.text)
        
except requests.exceptions.ConnectionError:
    print("❌ Connection Error: Could not connect to server")
    print("   Make sure the Flask server is running on http://localhost:5000")
except requests.exceptions.Timeout:
    print("❌ Timeout: Server took too long to respond")
except Exception as e:
    print(f"❌ Error: {str(e)}")
