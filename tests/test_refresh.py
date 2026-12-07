from load_db import roster_date
from refresh import ROSTER_LINK, Links


def test_roster_date_from_the_first_page():
    text = """
                 Recognized Organizations and Accredited Representatives Roster
                               Report Last Updated on: 12/06/26
    """
    assert roster_date(text) == "2026-12-06"


def test_roster_date_missing():
    assert roster_date("no date here") is None


def test_finds_the_roster_listed_by_state():
    page = """
      <a href="/media/1193706/dl?inline" target="_blank">Recognized Organizations List</a> (PDF)
      <a href="/eoir/media/1398081/dl?inline">Organizations and Representatives,
         <span>Listed by State</span></a> (PDF)
    """
    parser = Links()
    parser.feed(page)
    hrefs = [href for href, text in parser.links if ROSTER_LINK.search(text)]
    assert hrefs == ["/eoir/media/1398081/dl?inline"]
