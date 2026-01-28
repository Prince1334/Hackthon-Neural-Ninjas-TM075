from flask import Flask, request, jsonify, send_from_directory
from flask_cors import CORS
from langchain_ollama import ChatOllama
import json
import re

app = Flask(__name__)
CORS(app)

# Initialize the LLM
llm = ChatOllama(model="aryu:3b")

def parse_json_response(response_text):
    """
    Parse and classify JSON response from LLM.
    Handles Ayurvedic disease model output format with specific keys.
    """
    try:
        # Clean up the response - remove special tokens and extra whitespace
        cleaned_text = response_text.strip()
        
        # Find JSON in the response (handles both plain and escaped JSON)
        # Try to extract JSON pattern
        json_match = re.search(r'\{[^{}]*"patient precaution"[^{}]*"ayurvedic medicine"[^{}]*"food recommendation"[^{}]*\}', cleaned_text, re.DOTALL)
        
        if not json_match:
            # Try simpler pattern
            json_match = re.search(r'\{.*?\}', cleaned_text, re.DOTALL)
        
        
        data = None
        
        if json_match:
            json_str = json_match.group(0)
            # Handle escaped quotes
            json_str = json_str.replace('\\"', '"')
            data = json.loads(json_str)
            
        # Fallback: parsing failed or no match found. Try to repair truncated JSON.
        if not data:
            start_match = re.search(r'\{', cleaned_text)
            if start_match:
                # Take everything from { to the end
                potential_json = cleaned_text[start_match.start():]
                potential_json = potential_json.replace('\\"', '"')
                
                # Try to repair by appending braces (up to 5 levels deep)
                for i in range(6):
                    try:
                        suffix = "}" * i
                        temp_str = potential_json + suffix
                        data = json.loads(temp_str)
                        print(f"🔧 Successfully repaired JSON with {i} closing braces")
                        break
                    except json.JSONDecodeError:
                        continue
        
        if data:
            # Classify the data based on keys
            classified = {
                'raw_data': data,
                'classified': {}
            }
            
            # Categorize keys based on Ayurvedic model output
            for key, value in data.items():
                key_lower = key.lower()
                
                # Patient Precaution
                if 'precaution' in key_lower:
                    if 'precautions' not in classified['classified']:
                        classified['classified']['precautions'] = {}
                    classified['classified']['precautions'][key] = value
                
                # Ayurvedic Medicine
                elif 'ayurvedic' in key_lower or ('medicine' in key_lower and 'ayurvedic' not in key_lower):
                    if 'medicines' not in classified['classified']:
                        classified['classified']['medicines'] = {}
                    classified['classified']['medicines'][key] = value
                
                # Food Recommendation
                elif 'food' in key_lower or 'recommendation' in key_lower:
                    if 'diet' not in classified['classified']:
                        classified['classified']['diet'] = {}
                    classified['classified']['diet'][key] = value
                
                # Disease/Condition Info
                elif any(word in key_lower for word in ['disease', 'condition', 'illness', 'diagnosis']):
                    if 'disease_info' not in classified['classified']:
                        classified['classified']['disease_info'] = {}
                    classified['classified']['disease_info'][key] = value
                
                # Symptoms
                elif any(word in key_lower for word in ['symptom', 'sign']):
                    if 'symptoms' not in classified['classified']:
                        classified['classified']['symptoms'] = {}
                    classified['classified']['symptoms'][key] = value
                
                # Treatment (general)
                elif any(word in key_lower for word in ['treatment', 'remedy', 'cure', 'therapy']):
                    if 'treatment' not in classified['classified']:
                        classified['classified']['treatment'] = {}
                    classified['classified']['treatment'][key] = value
                
                # Causes
                elif any(word in key_lower for word in ['cause', 'reason', 'etiology']):
                    if 'causes' not in classified['classified']:
                        classified['classified']['causes'] = {}
                    classified['classified']['causes'][key] = value
                
                # Prevention (general)
                elif 'prevention' in key_lower:
                    if 'prevention' not in classified['classified']:
                        classified['classified']['prevention'] = {}
                    classified['classified']['prevention'][key] = value
                
                # Other
                else:
                    if 'other' not in classified['classified']:
                        classified['classified']['other'] = {}
                    classified['classified']['other'][key] = value
            
            return classified
        else:
            # If still no JSON found, return the text as is
            return {
                'raw_data': {'response': response_text},
                'classified': {
                    'other': {'response': response_text}
                }
            }
    except json.JSONDecodeError as e:
        # If JSON parsing fails, return the raw text
        return {
            'raw_data': {'response': response_text, 'error': str(e)},
            'classified': {
                'other': {'response': response_text}
            }
        }
    except Exception as e:
        # Catch any other errors
        return {
            'raw_data': {'response': response_text, 'error': str(e)},
            'classified': {
                'other': {'response': response_text}
            }
        }

@app.route('/')
def index():
    return send_from_directory('.', 'index.html')

@app.route('/<path:path>')
def serve_static(path):
    return send_from_directory('.', path)

@app.route('/chat', methods=['POST'])
def chat():
    try:
        data = request.json
        user_message = data.get('message', '')
        
        if not user_message:
            return jsonify({'error': 'No message provided'}), 400
        
        # Get response from LLM
        response = llm.invoke(f'{{"Disease": "{user_message}"}}')
        response_text = response.content
        
        # Parse and classify the response
        classified_response = parse_json_response(response_text)
        
        return jsonify({
            'success': True,
            'response': response_text,
            'classified': classified_response
        })
    
    except Exception as e:
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':

    app.run(debug=True, port=5000)
