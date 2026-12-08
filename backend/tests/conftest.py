import os

os.environ.setdefault("DISABLE_SQLALCHEMY_CEXT", "1")
# Tests drive the job queue explicitly via jobs.run_once(); no background threads.
os.environ.setdefault("JOB_WORKERS", "0")
os.environ.setdefault("LOG_FORMAT", "text")
