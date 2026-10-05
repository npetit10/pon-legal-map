"""Tests for classify.py and parse.py, using lines copied from the roster PDF text.

Column positions matter to the classifier, so fixtures keep the PDF layout:
names at the left margin, state and city headings indented past column 20.
"""

from collections import defaultdict
from textwrap import dedent

import pytest

from classify import label_lines
from parse import SRC, normalize_zip, parse, split_city_line, to_date


def lines(text):
    return dedent(text).strip("\n").splitlines(keepends=True)


def labels(text):
    return [label for label, _ in label_lines(lines(text))]


def parsed(text):
    orgs, offices, problems = parse(lines(text))
    return list(orgs.values()), offices, problems


ALABAMA = """
                                  ALABAMA

Recognized                                   Date      Recognition Organization
Organization                                 Recognized Expiration Date Status
                                  Birmingham
Hispanic and Immigrant Center of Alabama     10/10/08  06/08/26* Active
                                                       (Pending Renewal)
Principal Office
117 South Crest Drive
Birmingham, AL 35209
(205) 942-5505
Inspiritus, Inc.                             10/24/14  03/31/27  Active
Birmingham Extension Office
117 Southcrest Drive Suite 104
Birmingham, AL 35209
(404) 875-0201
"""


# --- classify ---------------------------------------------------------------


def test_labels_a_simple_section():
    assert labels(ALABAMA) == [
        "STATE", "BLANK", "HEADER", "HEADER", "CITY",
        "ORG_WITH_DATES", "STATUS_CONT", "OFFICE_TYPE", "ADDRESS", "CITY_STATE_ZIP", "PHONE",
        "ORG_WITH_DATES", "OFFICE_TYPE", "ADDRESS", "CITY_STATE_ZIP", "PHONE",
    ]  # fmt: skip


def test_text_before_the_first_state_is_preamble():
    assert labels("""
        Report Last Updated on: 09/13/26
        Asterisk * denotes pending renewal.
                                          ALABAMA
    """) == ["PREAMBLE", "PREAMBLE", "STATE"]


@pytest.mark.parametrize(
    "label_line",
    ["Riverside Extension Offie", "Mobile extension office", "1308 E. Olive Ave Extension Office"],
)
def test_office_label_variants(label_line):
    text = f"""
                              CALIFORNIA
        Some Organization                            08/25/15  12/16/26  Active
        {label_line}
        3610 Central Avenue, Suite 204
    """
    assert labels(text)[2] == "OFFICE_TYPE"


def test_office_word_on_a_street_line_is_an_address():
    assert labels("""
                              CALIFORNIA
        Some Organization                            08/25/15  12/16/26  Active
        Principal Office
        c/o Lutheran Social Service Office
        Fresno, CA 93721
    """)[3] == "ADDRESS"


@pytest.mark.parametrize("zip_line", ["Trenton, NJ 8611", "Detroit, MI 482102416"])
def test_mangled_zips_still_end_an_address(zip_line):
    assert labels(f"""
                              NEW JERSEY
        Some Organization                            07/24/13  02/20/26  Active
        Principal Office
        714-716 S. Clinton Avenue
        {zip_line}
    """)[-1] == "CITY_STATE_ZIP"


# --- helpers ----------------------------------------------------------------


@pytest.mark.parametrize(
    ("digits", "expected"),
    [("35209", "35209"), ("8611", "08611"), ("482102416", "48210"), ("21102416", "02110")],
)
def test_normalize_zip(digits, expected):
    assert normalize_zip(digits) == expected


def test_to_date_uses_the_right_century():
    assert to_date("05/30/96") == "1996-05-30"
    assert to_date("01/13/32") == "2032-01-13"


def test_split_city_line_with_street_and_city_on_one_line():
    assert split_city_line("1819 Gull Road Kalamazoo, MI 49048", "Kalamazoo") == (
        "1819 Gull Road", "Kalamazoo", "MI", "49048",
    )  # fmt: skip


def test_split_city_line_city_only():
    assert split_city_line("Kalamazoo, MI 49048", "Kalamazoo") == ("", "Kalamazoo", "MI", "49048")


def test_split_city_line_city_differs_from_heading():
    # The heading is only a hint; a different city falls back to the comma split.
    assert split_city_line("Birmingham, AL 35209", "Hoover") == ("", "Birmingham", "AL", "35209")


# --- parse ------------------------------------------------------------------


def test_parses_organizations_and_offices():
    orgs, offices, problems = parsed(ALABAMA)
    assert problems == []
    assert orgs[0] == {
        "name": "Hispanic and Immigrant Center of Alabama",
        "recognized_date": "2008-10-10",
        "expiration_date": "2026-06-08",
        "status": "Active",
        "pending_renewal": True,
    }
    assert orgs[1]["pending_renewal"] is False
    assert offices[0] == {
        "org": ("Hispanic and Immigrant Center of Alabama", "2008-10-10"),
        "office_type": "Principal Office",
        "street": "117 South Crest Drive",
        "city": "Birmingham",
        "state": "AL",
        "zip": "35209",
        "phone": "(205) 942-5505",
        "mailing_address": None,
        "section_state": "ALABAMA",
        "section_city": "Birmingham",
    }
    assert offices[1]["office_type"] == "Birmingham Extension Office"


def test_wrapped_organization_name():
    orgs, offices, problems = parsed("""
                                  ARKANSAS
                                  Little Rock
        Catholic Immigration Services - Little Rock, Catholic Charities of Arkansas, Diocese of 05/30/96 01/13/32 Active
        Little Rock
        Principal Office
        2500 N. Tyler Street
        Little Rock, AR 72207
        (501) 664-0340
    """)
    assert problems == []
    assert orgs[0]["name"] == (
        "Catholic Immigration Services - Little Rock, Catholic Charities of Arkansas, "
        "Diocese of Little Rock"
    )
    assert orgs[0]["recognized_date"] == "1996-05-30"
    assert offices[0]["office_type"] == "Principal Office"


def test_undated_name_is_another_office_of_the_same_organization():
    orgs, offices, problems = parsed("""
                                  ARIZONA
                                  Phoenix
        Florence Immigrant and Refugee Rights Project 08/07/25 08/07/31  Active
        Principal Office
        P.O. Box 32670
        Phoenix, AZ 85064
        (602) 307-1008
        Florence Immigrant and Refugee Rights Project
        Phoenix Extension Office
        2025 N. 3rd Street, Suite 205
        Phoenix, AZ 85004
        (602) 307-1008
    """)
    assert problems == []
    assert len(orgs) == 1
    assert [o["office_type"] for o in offices] == ["Principal Office", "Phoenix Extension Office"]
    assert offices[0]["org"] == offices[1]["org"]


def test_same_organization_under_two_cities_is_one_organization():
    orgs, offices, _ = parsed("""
                                  ALABAMA
                                  Dothan
        Catholic Social Services Archdiocese of Mobile 09/09/25 09/09/31 Active
        Dothan Extension Office
        557 West Main Street
        Dothan, AL 36302
        (334) 793-3601
                                  Mobile
        Catholic Social Services Archdiocese of Mobile 09/09/25 09/09/31 Active
        Principal Office
        188 South Florida Street
        Mobile, AL 36606
        (251) 434-1550
    """)
    assert len(orgs) == 1
    assert [o["city"] for o in offices] == ["Dothan", "Mobile"]


def test_street_and_city_on_one_line_then_repeated():
    _, offices, problems = parsed("""
                                  MICHIGAN
                                  Kalamazoo
        Catholic Charities Diocese of Kalamazoo      11/14/24  11/14/26  Active
        Principal Office
        1819 Gull Road Kalamazoo, MI 49048
        Kalamazoo, MI 49048
        (269) 381-9800
    """)
    assert problems == []
    assert offices[0]["street"] == "1819 Gull Road"
    assert offices[0]["city"] == "Kalamazoo"


def test_mailing_address_is_kept_apart_from_the_street():
    _, offices, _ = parsed("""
                                  CALIFORNIA
                                  Brentwood
        Immigration Institute of the Bay Area        06/24/25  06/24/31  Active
        Brentwood Extension Office
        201 Sand Creek Road, Suite L
        Mailing Address: P.O. Box 337, Brentwood, CA 94513
        Brentwood, CA 94513
        (925) 237-8581
    """)
    assert offices[0]["street"] == "201 Sand Creek Road, Suite L"
    assert offices[0]["mailing_address"] == "P.O. Box 337, Brentwood, CA 94513"
    assert offices[0]["zip"] == "94513"


def test_unrecognized_office_label_comes_from_the_last_name_line():
    orgs, offices, problems = parsed("""
                                  WISCONSIN
                                  Appleton
        World Relief                                 09/25/24  09/25/30  Active
        World Relief Wisconsin - Fox Valley
        510 East Wisconsin Avenue
        Appleton, WI 54911
        (920) 231-3600
    """)
    assert problems == []
    assert orgs[0]["name"] == "World Relief"
    assert offices[0]["office_type"] == "World Relief Wisconsin - Fox Valley"
    assert offices[0]["street"] == "510 East Wisconsin Avenue"


def test_stops_at_the_representative_listing():
    _, offices, _ = parsed(ALABAMA + """
Recognized                                   Accredited Representative  Expiration Date Status
Hispanic and Immigrant Center of Alabama     Doe, Jane (DHS only)       04/12/27  Active
""")
    assert len(offices) == 2


def test_reports_an_office_with_no_dated_organization():
    _, _, problems = parsed("""
                                  ALABAMA
                                  Mobile
        Unknown Organization
        Principal Office
        1 Main Street
        Mobile, AL 36606
    """)
    assert problems == ["office under an organization with no dates: Unknown Organization"]


# --- the real roster --------------------------------------------------------


@pytest.mark.skipif(not SRC.exists(), reason="run extract.py first")
def test_full_roster_parses_cleanly():
    with SRC.open(encoding="utf-8") as f:
        orgs, offices, problems = parse(f)
    assert problems == []
    assert len(orgs) > 500 and len(offices) > len(orgs)
    assert all(o["city"] and o["state"] and o["zip"] for o in offices)
    # Each state heading should map to exactly one postal abbreviation.
    abbrevs = defaultdict(set)
    for o in offices:
        abbrevs[o["section_state"]].add(o["state"])
    assert {k: v for k, v in abbrevs.items() if len(v) != 1} == {}
