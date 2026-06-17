import os
import requests
import feedparser
from flask import Flask, jsonify, render_template
from bs4 import BeautifulSoup
import re
import time

app = Flask(__name__, static_folder="static", template_folder="templates")

FEED_URL = "https://docs.cloud.google.com/feeds/bigquery-release-notes.xml"

@app.route("/")
def index():
    return render_template("index.html")

@app.route("/api/releases")
def get_releases():
    try:
        # Fetch the release notes feed
        headers = {
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
        }
        response = requests.get(FEED_URL, headers=headers, timeout=15)
        response.raise_for_status()
        
        # Parse XML feed
        feed = feedparser.parse(response.content)
        
        releases = []
        for entry in feed.entries:
            # Extract HTML content
            content_html = ""
            if "content" in entry and entry.content:
                content_html = entry.content[0].value
            elif "summary" in entry:
                content_html = entry.summary
            else:
                content_html = entry.get("description", "")
                
            # Date formatting
            parsed_date = entry.get("published_parsed") or entry.get("updated_parsed")
            if parsed_date:
                formatted_date = time.strftime("%B %d, %Y", parsed_date)
                iso_date = time.strftime("%Y-%m-%d", parsed_date)
            else:
                raw_date = entry.get("updated", entry.get("published", ""))
                formatted_date = raw_date[:10] if len(raw_date) >= 10 else raw_date
                iso_date = formatted_date

            # Clean content using BeautifulSoup to extract plain text
            soup = BeautifulSoup(content_html, "html.parser")
            text_content = soup.get_text()
            
            # Identify release type (Feature, Changed, Deprecated, Fixed, etc.)
            # BigQuery release notes contain <h3> tags indicating type (e.g. <h3>Announcement</h3> or <h3>Feature</h3>)
            h3_tag = soup.find("h3")
            release_type = "General"
            if h3_tag:
                raw_type = h3_tag.get_text().strip()
                # Normalize types to: Feature, Update, Fix, Deprecation, General
                if raw_type.lower() in ["feature", "new"]:
                    release_type = "Feature"
                elif raw_type.lower() in ["changed", "update", "announcement"]:
                    release_type = "Update"
                elif raw_type.lower() in ["fixed", "bug", "fix"]:
                    release_type = "Fix"
                elif raw_type.lower() in ["deprecated", "deprecation"]:
                    release_type = "Deprecation"
                else:
                    release_type = raw_type
            else:
                # Fallback to text matching
                if "feature:" in text_content.lower() or "new:" in text_content.lower():
                    release_type = "Feature"
                elif "changed:" in text_content.lower() or "update:" in text_content.lower() or "announcement:" in text_content.lower():
                    release_type = "Update"
                elif "deprecated:" in text_content.lower():
                    release_type = "Deprecation"
                elif "fixed:" in text_content.lower() or "bug:" in text_content.lower():
                    release_type = "Fix"

            # Format clean title
            raw_title = entry.get("title", "").strip()
            # Check if title is a generic date (e.g. "June 16, 2026" or "BigQuery release note for 2026-06-16")
            is_generic_title = (
                re.match(r"BigQuery release note for \d{4}-\d{2}-\d{2}", raw_title) or
                re.match(r"^[A-Za-z]+ \d{1,2}, \d{4}$", raw_title) or
                raw_title == formatted_date
            )
            
            if is_generic_title:
                # Find the first paragraph or list item
                first_p = soup.find(["p", "li"])
                if first_p:
                    first_p_text = first_p.get_text().strip()
                    # Clean up common prefixes from sentences
                    first_p_text = re.sub(r'^(Feature|Changed|Deprecated|Fixed|Bug|Update|New|Announcement):\s*', '', first_p_text, flags=re.IGNORECASE)
                    
                    # Take the first sentence
                    sentences = re.split(r'\.\s+', first_p_text)
                    first_sentence = sentences[0].strip()
                    if first_sentence:
                        # Append a period if it doesn't have one and is a complete sentence
                        if not first_sentence.endswith('.') and len(first_sentence) > 10:
                            first_sentence += '.'
                        
                        if len(first_sentence) > 75:
                            clean_title = first_sentence[:72] + "..."
                        else:
                            clean_title = first_sentence
                    else:
                        clean_title = f"BigQuery Update ({formatted_date})"
                else:
                    clean_title = f"BigQuery Update ({formatted_date})"
            else:
                clean_title = raw_title

            # Generate default tweet text
            # Format: 🚀 BigQuery Update ([Date]): [Summary] #GoogleCloud #BigQuery [Link]
            link = entry.get("link", "https://cloud.google.com/bigquery/docs/release-notes")
            
            # Decompose h3 elements to avoid header tags bleeding into text excerpts
            clean_soup = BeautifulSoup(content_html, "html.parser")
            for h3 in clean_soup.find_all("h3"):
                h3.decompose()
            plain_text_clean = " ".join(clean_soup.get_text().split())
            
            # Strip tags and truncate summary for tweet
            max_summary_len = 160
            summary_excerpt = plain_text_clean
            if len(summary_excerpt) > max_summary_len:
                summary_excerpt = summary_excerpt[:max_summary_len] + "..."

            releases.append({
                "id": entry.get("id") or link or clean_title,
                "title": clean_title,
                "link": link,
                "date": formatted_date,
                "iso_date": iso_date,
                "type": release_type,
                "content": content_html,
                "plain_text": plain_text_clean,
                "default_tweet": f"🚀 BigQuery Update ({formatted_date}):\n\n{summary_excerpt}\n\n#GoogleCloud #BigQuery"
            })
            
        return jsonify({
            "status": "success",
            "releases": releases
        })
    except Exception as e:
        return jsonify({
            "status": "error",
            "message": str(e)
        }), 500

if __name__ == "__main__":
    # Use environment port if defined, default to 5001
    port = int(os.environ.get("PORT", 5001))
    app.run(host="0.0.0.0", port=port, debug=True)
