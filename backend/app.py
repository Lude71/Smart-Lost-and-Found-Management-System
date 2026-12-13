from flask import Flask, jsonify, request
from flask_cors import CORS
from flask_jwt_extended import JWTManager, create_access_token, jwt_required, get_jwt
from models import db, bcrypt, User, LostItem, FoundItem, Claim

def create_app():
    app = Flask(__name__)
    
    app.config["SECRET_KEY"] = "dev-secret-change-me"
    app.config["JWT_SECRET_KEY"] = "dev-jwt-secret-change-me"
    app.config["SQLALCHEMY_DATABASE_URI"] = "sqlite:///lostfound.db"
    app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

    CORS(app)
    db.init_app(app)
    bcrypt.init_app(app)
    JWTManager(app)

    # --- HEALTH ---
    @app.route('/api/health')
    def health():
        return jsonify({"success": True, "message": "Backend is alive!"})

    # --- AUTH ---
    @app.route('/api/auth/register', methods=['POST'])
    def register():
        data = request.get_json() or {}
        if not data.get("name") or not data.get("email") or not data.get("password"):
            return jsonify(success=False, message="Name, email, and password are required"), 400
        
        if User.query.filter_by(email=data["email"]).first():
            return jsonify(success=False, message="Email already registered"), 409

        hashed_password = bcrypt.generate_password_hash(data["password"]).decode('utf-8')
        user = User(name=data["name"], email=data["email"], phone=data.get("phone"), password_hash=hashed_password, role="user")
        db.session.add(user)
        db.session.commit()
        return jsonify(success=True, message="User registered successfully", data={"id": user.id}), 201

    @app.route('/api/auth/login', methods=['POST'])
    def login():
        data = request.get_json() or {}
        user = User.query.filter_by(email=data.get("email")).first()
        if not user or not bcrypt.check_password_hash(user.password_hash, data.get("password", "")):
            return jsonify(success=False, message="Invalid email or password"), 401

        token = create_access_token(identity=str(user.id), additional_claims={"role": user.role, "name": user.name})
        return jsonify(success=True, data={"token": token, "role": user.role})

    # --- LOST ITEMS ---
    @app.route('/api/lost-items', methods=['POST'])
    def create_lost_item():
        data = request.get_json() or {}
        if not data.get("title"): return jsonify(success=False, message="Title is required"), 400
        item = LostItem(user_id=1, title=data["title"], description=data.get("description"), category=data.get("category"), location_lost=data.get("location_lost"), date_lost=data.get("date_lost"), status="open")
        db.session.add(item)
        db.session.commit()
        return jsonify(success=True, message="Lost item reported", data={"id": item.id}), 201

    @app.route('/api/lost-items', methods=['GET'])
    def get_lost_items():
        query = LostItem.query
        category = request.args.get('category')
        search = request.args.get('search')
        if category: query = query.filter(LostItem.category.ilike(f"%{category}%"))
        if search: query = query.filter(LostItem.title.ilike(f"%{search}%") | LostItem.description.ilike(f"%{search}%"))
        items = query.all()
        return jsonify(success=True, data=[{"id": i.id, "title": i.title, "description": i.description, "category": i.category, "location_lost": i.location_lost, "status": i.status} for i in items])

    # --- FOUND ITEMS ---
    @app.route('/api/found-items', methods=['POST'])
    def create_found_item():
        data = request.get_json() or {}
        if not data.get("title"): return jsonify(success=False, message="Title is required"), 400
        item = FoundItem(finder_id=1, title=data["title"], description=data.get("description"), category=data.get("category"), location_found=data.get("location_found"), date_found=data.get("date_found"), status="available")
        db.session.add(item)
        db.session.commit()
        return jsonify(success=True, message="Found item reported", data={"id": item.id}), 201

    @app.route('/api/found-items', methods=['GET'])
    def get_found_items():
        query = FoundItem.query
        category = request.args.get('category')
        search = request.args.get('search')
        if category: query = query.filter(FoundItem.category.ilike(f"%{category}%"))
        if search: query = query.filter(FoundItem.title.ilike(f"%{search}%") | FoundItem.description.ilike(f"%{search}%"))
        items = query.all()
        return jsonify(success=True, data=[{"id": i.id, "title": i.title, "description": i.description, "category": i.category, "location_found": i.location_found, "status": i.status} for i in items])

    # --- CLAIMS ---
    @app.route('/api/claims', methods=['POST'])
    def submit_claim():
        data = request.get_json() or {}
        if not data.get("found_item_id") or not data.get("proof_description"):
            return jsonify(success=False, message="Missing fields"), 400
        item = FoundItem.query.get(data["found_item_id"])
        if not item:
            return jsonify(success=False, message="Found item not found"), 404
        claim = Claim(found_item_id=item.id, claimant_id=1, proof_description=data["proof_description"], status="pending")
        db.session.add(claim)
        item.status = "matched"
        db.session.commit()
        return jsonify(success=True, message="Claim submitted successfully", data={"id": claim.id}), 201

    # --- ADMIN ---
    @app.route('/api/admin/claims', methods=['GET'])
    def get_all_claims():
        claims = Claim.query.all()
        return jsonify(success=True, data=[{"id": c.id, "found_item_id": c.found_item_id, "claimant_id": c.claimant_id, "status": c.status, "proof_description": c.proof_description} for c in claims])

    @app.route('/api/admin/claims/<int:claim_id>', methods=['PUT'])
    def review_claim(claim_id):
        claim = Claim.query.get(claim_id)
        if not claim: return jsonify(success=False, message="Claim not found"), 404
        decision = (request.get_json() or {}).get("decision")
        if decision == "approve":
            claim.status = "approved"
            item = FoundItem.query.get(claim.found_item_id)
            if item: item.status = "returned"
        elif decision == "reject":
            claim.status = "rejected"
        else:
            return jsonify(success=False, message="Decision must be 'approve' or 'reject'"), 400
        db.session.commit()
        return jsonify(success=True, message=f"Claim {decision}d")

        @app.route('/api/auth/logout', methods=['POST'])
    @jwt_required()
    def logout():
        return jsonify(success=True, message="Successfully logged out. Please delete your token.")

    with app.app_context():
        db.create_all()

    return app

if __name__ == '__main__':
    app = create_app()
    app.run(debug=True, port=5000)