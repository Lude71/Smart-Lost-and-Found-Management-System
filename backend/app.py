from flask import Flask, jsonify

app = Flask(__name__)

@app.route('/api/health')
def health():
    return jsonify({"success": True, "message": "Backend is alive!"})

if __name__ == '__main__':
    app.run(debug=True, port=5000)