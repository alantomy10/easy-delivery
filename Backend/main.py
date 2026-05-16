from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from database import init_db, seed_db
from routers import auth, orders, agents, zones, routes, dashboard

app = FastAPI(title="EasyDelivery API", version="1.0.0")

# CORS - allow React Native / Expo to connect
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include all routers
app.include_router(auth.router)
app.include_router(orders.router)
app.include_router(agents.router)
app.include_router(zones.router)
app.include_router(routes.router)
app.include_router(dashboard.router)


@app.on_event("startup")
def startup():
    init_db()
    seed_db()
    print("EasyDelivery API ready")


@app.get("/")
def root():
    return {"message": "EasyDelivery API", "version": "1.0.0", "docs": "/docs"}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
