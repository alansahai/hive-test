from flask import Flask, render_template, Response
import pandas as pd
import os
import re
import json
from google.oauth2 import service_account
from googleapiclient.discovery import build

app = Flask(__name__)
app.secret_key = "hive_secret_key_dev"

# 🟢 NEW DYNAMIC CONFIG ROUTE 🟢
@app.route('/firebase-config.js')
def firebase_config_js():
    # 1. Get Config from Environment (Vercel)
    firebase_conf_str = os.environ.get("FIREBASE_CONFIG_JSON")
    
    # 2. Fallback for Local Dev (Safe to leave empty keys here)
    default_config = {
        "apiKey": "YOUR_API_KEY",
        "authDomain": "YOUR_PROJECT.firebaseapp.com",
        "projectId": "YOUR_PROJECT_ID",
        "storageBucket": "YOUR_PROJECT.appspot.com",
        "messagingSenderId": "YOUR_SENDER_ID",
        "appId": "YOUR_APP_ID"
    }

    if firebase_conf_str:
        config_data = json.loads(firebase_conf_str)
    else:
        config_data = default_config

    # 3. Create the JavaScript content
    js_content = f"window.FIREBASE_CONFIG = {json.dumps(config_data)};"
    
    # 4. Return as a proper JavaScript file
    return Response(js_content, mimetype='application/javascript')

# --- CONFIGURATION ---
SHEET_SOURCES = [
    {
        "name": "IIC 7.0 (2024-25)",
        "id": "1StUu8F2juS4SQHd96GR8c8EtMI4m-3jhdfLUXn8bPIY", 
        "gid": 235241013,
        "cols": {
            "title": "Activity Name",
            "date": ["Start Date", "Date", "From Date"], # Checks multiple
            "image": ["Photograph1", "Image", "Photo", "Photograph"], 
            "desc": ["Description", "Descriptions", "Objective"]
        }
    },
    {
        "name": "IIC 6.0 (2023-24)",
        "id": "1kpDPyfdMjcQv8tAPjFcO5kL3pDEyTzzcgonaFDw2Uzc",
        "gid": 721132478,
        "cols": {
            "title": "Activity Name",
            "date": ["From Date", "Start Date", "Date"], 
            "image": ["Photo1", "Photo 1", "Image"], 
            "desc": ["Descriptions", "Description"]
        }
    }
]

SCOPES = ['https://www.googleapis.com/auth/spreadsheets.readonly']
SERVICE_ACCOUNT_FILE = 'credentials.json'

def get_credentials():
    # Check Env Var (Vercel)
    env_creds = os.environ.get("GOOGLE_CREDENTIALS_JSON")
    if env_creds:
        return service_account.Credentials.from_service_account_info(json.loads(env_creds), scopes=SCOPES)
    # Check Local File
    if os.path.exists(SERVICE_ACCOUNT_FILE):
        return service_account.Credentials.from_service_account_file(SERVICE_ACCOUNT_FILE, scopes=SCOPES)
    return None

def get_drive_direct_link(view_link):
    if not isinstance(view_link, str): return None
    match = re.search(r'/d/([a-zA-Z0-9_-]+)', view_link)
    if match:
        return f'https://drive.google.com/uc?export=view&id={match.group(1)}'
    return None

def get_sheet_title_by_gid(service, spreadsheet_id, gid):
    try:
        sheet_metadata = service.spreadsheets().get(spreadsheetId=spreadsheet_id).execute()
        for sheet in sheet_metadata.get('sheets', ''):
            if sheet['properties']['sheetId'] == gid:
                return sheet['properties']['title']
    except Exception as e:
        print(f"❌ Error access ID {spreadsheet_id}: {e}")
    return None

def load_all_events():
    creds = get_credentials()
    if not creds: 
        print("❌ No Credentials Found!")
        return {}

    service = build('sheets', 'v4', credentials=creds)
    grouped_events = {}

    for source in SHEET_SOURCES:
        version_name = source['name']
        print(f"\n🔍 Checking {version_name}...")
        
        try:
            # 1. Get Tab Name
            sheet_title = get_sheet_title_by_gid(service, source['id'], source['gid'])
            if not sheet_title:
                print(f"   ❌ Tab GID {source['gid']} not found. Did you SHARE the sheet with the client_email?")
                continue

            # 2. Fetch Data
            result = service.spreadsheets().values().get(
                spreadsheetId=source['id'], range=f"'{sheet_title}'!A1:Z").execute()
            rows = result.get('values', [])
            
            if not rows: 
                print("   ⚠️ Tab found but it is empty.")
                continue

            # 3. Process into DataFrame
            headers = [h.strip() for h in rows[0]]
            print(f"   ✅ Columns Found: {headers}") # DEBUG PRINT
            
            data_rows = rows[1:]
            max_len = len(headers)
            normalized_data = [row + [''] * (max_len - len(row)) for row in data_rows]
            df = pd.DataFrame(normalized_data, columns=headers)

            events_list = []
            col_map = source['cols']

            for index, row in df.iterrows():
                # Title
                title = str(row.get(col_map['title'], 'Untitled')).strip()
                if not title or title.lower() == 'untitled': continue

                # Date (Try multiple keys)
                date_val = "TBA"
                for d_key in col_map['date']:
                    if d_key in df.columns and str(row.get(d_key)) != 'nan':
                        date_val = str(row.get(d_key))
                        break

                # Image (Try multiple keys)
                raw_image = ""
                for img_key in col_map['image']:
                    if img_key in df.columns:
                        val = str(row.get(img_key, ''))
                        if val and val.lower() != 'nan':
                            raw_image = val
                            break
                
                # Description
                desc = "No description."
                for desc_key in col_map['desc']:
                    if desc_key in df.columns:
                        val = str(row.get(desc_key, ''))
                        if val and len(val) > 5:
                            desc = val
                            break

                # Full Details
                full_details = row.to_dict()
                clean_details = {k: v for k, v in full_details.items() if str(v).lower() != 'nan' and str(v) != ''}

                events_list.append({
                    'id': f"{source['gid']}-{index}",
                    'title': title,
                    'category': str(row.get('Activity Category', 'General')),
                    'start_date': date_val,
                    'image': get_drive_direct_link(raw_image),
                    'raw_link': raw_image,
                    'description': desc,
                    'details': clean_details,
                    'student_count': row.get('Student Participants', 0),
                    'faculty_count': row.get('Faculty Participants', 0)
                })
            
            grouped_events[version_name] = events_list
            print(f"   ✅ Loaded {len(events_list)} events.")

        except Exception as e:
            print(f"   ❌ Error processing {version_name}: {e}")
            grouped_events[version_name] = []

    return grouped_events

@app.route('/')
def home(): return render_template('index.html')

@app.route('/events.html')
def events():
    grouped_data = load_all_events()
    return render_template('events.html', grouped_events=grouped_data)

@app.route('/<page_name>')
def other_pages(page_name):
    try: return render_template(page_name)
    except: return "Page not found", 404

if __name__ == '__main__':
    app.run(debug=True, port=5000)