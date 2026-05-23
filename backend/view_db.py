import sqlite3

conn = sqlite3.connect('gutpulse.db')
conn.row_factory = sqlite3.Row
c = conn.cursor()

# List tables
c.execute("SELECT name FROM sqlite_master WHERE type='table'")
tables = [r[0] for r in c.fetchall()]
print(f"Tables: {tables}\n")

for table in tables:
    c.execute(f"SELECT * FROM {table}")
    rows = c.fetchall()
    print(f"--- {table} ({len(rows)} rows) ---")
    for row in rows[:5]:
        print(dict(row))
    if len(rows) > 5:
        print(f"  ... and {len(rows) - 5} more")
    print()

conn.close()
