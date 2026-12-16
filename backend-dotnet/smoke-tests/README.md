# Smoke tests (Python 3, no dependencies)

Start the API first, then run from this folder:

    # raise the auth rate limit so the suite is not throttled
    RateLimiting__AuthPermitPerMinute=5000 dotnet run --project ../src/WorkshopOS.Api --launch-profile http > api.log 2>&1

    python t_auth.py      # login/signup/OTP/reset security (reads OTP codes from api.log; needs Email:Host empty)
    python t_crud.py      # CRUD, validation and relationship checks across the modules
    # restart with Auth__RequireAuthentication=true, then:
    python t_enforce.py   # 401/403 enforcement

Set API_LOG=path if the log file is elsewhere. Base URL is http://127.0.0.1:5199.
