from flask import Blueprint, request, jsonify
from flask_jwt_extended import create_access_token, jwt_required, get_jwt_identity
from models import db, User, bcrypt

auth_bp = Blueprint("auth", __name__)

@auth_bp.post("/register")
def register():
    data = request.get_json() or {}
    if not data.get("name") or not data.get("email") or not data.get("password"):
        return jsonify(success=False, message="Name, email, and password are required"), 400
    
    if User.query.filter_by(email=data["email"]).first():
        return jsonify(success=False, message="Email already registered"), 409

    hashed_password = bcrypt.generate_password_hash(data["password"]).decode('utf-8')
    
    user = User(
        name=data["name"],
        email=data["email"],
        phone=data.get("phone"),
        password_hash=hashed_password,
        role="user"
    )
    db.session.add(user)
    db.session.commit()
    
    return jsonify(success=True, message="User registered successfully", data={"id": user.id}), 201

@auth_bp.post("/login")
def login():
    data = request.get_json() or {}
    user = User.query.filter_by(email=data.get("email")).first()
    
    if not user or not bcrypt.check_password_hash(user.password_hash, data.get("password", "")):
        return jsonify(success=False, message="Invalid email or password"), 401

    token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role, "name": user.name}
    )
    
    return jsonify(success=True, data={"token": token, "role": user.role})