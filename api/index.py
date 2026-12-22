from app import app
from weekly_performance import register_weekly_performance
from mobile_api import mobile_api

# Vercel Python serverless entry point
register_weekly_performance(app)
app.register_blueprint(mobile_api)
