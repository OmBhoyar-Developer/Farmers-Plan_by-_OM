from fastapi import APIRouter, Request

router = APIRouter(prefix="/api/control", tags=["control"])

@router.get("/crop-profile")
async def get_crop_profile(request: Request):
    return request.app.state.crop_profile
