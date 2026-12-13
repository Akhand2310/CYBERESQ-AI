from typing import List
from app.schemas.dashboard import OfficialResource

VERIFIED_DATE = "2026-12-13"

OFFICIAL_RESOURCES: List[OfficialResource] = [
    OfficialResource(
        id="in-ncrp",
        name="National Cyber Crime Reporting Portal (NCRP / I4C)",
        region="India",
        category="Cybercrime & Financial Fraud Reporting",
        url="https://cybercrime.gov.in",
        helpline="1930",
        description=(
            "Official Government of India portal (Ministry of Home Affairs / Indian Cyber Crime "
            "Coordination Centre) to report all types of cybercrimes, online financial frauds, "
            "account takeovers, and impersonation."
        ),
        when_to_use=(
            "Use immediately if money was debited, UPI/card/banking credentials were exposed, "
            "or a cybercrime incident occurred in India. Call 1930 immediately for financial fraud."
        ),
        verified_source="Ministry of Home Affairs, Government of India",
        verified_date=VERIFIED_DATE,
    ),
    OfficialResource(
        id="in-chakshu",
        name="Sanchar Saathi — Chakshu (Report Suspected Fraud Communication)",
        region="India",
        category="Phishing Calls, SMS & WhatsApp Fraud",
        url="https://www.sancharsaathi.gov.in",
        helpline=None,
        description=(
            "Department of Telecommunications (DoT) portal enabling citizens to report "
            "suspected fraudulent calls, SMS, or WhatsApp messages involving KYC scams, "
            "impersonation, or malicious links before or after loss."
        ),
        when_to_use=(
            "Use when you receive suspicious calls, SMS, or messaging-app lures pretending to be "
            "banks, telecom operators, or government officials."
        ),
        verified_source="Department of Telecommunications, Government of India",
        verified_date=VERIFIED_DATE,
    ),
    OfficialResource(
        id="in-rbi-cms",
        name="RBI Complaint Management System (CMS)",
        region="India",
        category="Banking & Digital Payment Disputes",
        url="https://cms.rbi.org.in",
        helpline="14440",
        description=(
            "Reserve Bank of India portal for lodging formal grievances against banks, NBFCs, "
            "or payment system providers if an unauthorised transaction dispute is unresolved."
        ),
        when_to_use=(
            "Use if your bank or payment provider does not resolve or respond satisfactorily to "
            "an unauthorised transaction or fraud dispute."
        ),
        verified_source="Reserve Bank of India (RBI)",
        verified_date=VERIFIED_DATE,
    ),
    OfficialResource(
        id="in-certin",
        name="CERT-In (Indian Computer Emergency Response Team)",
        region="India",
        category="Technical Advisories & Security Incident Coordination",
        url="https://www.cert-in.org.in",
        helpline=None,
        description=(
            "India's national nodal agency under MeitY publishing official vulnerability alerts, "
            "phishing advisories, and cybersecurity incident reporting guidelines."
        ),
        when_to_use=(
            "Use for organisational cybersecurity incident reporting, official vulnerability "
            "advisories, and national security best-practice guidance."
        ),
        verified_source="Ministry of Electronics and Information Technology (MeitY)",
        verified_date=VERIFIED_DATE,
    ),
    OfficialResource(
        id="intl-ic3",
        name="FBI Internet Crime Complaint Center (IC3)",
        region="International / United States",
        category="International Cybercrime Reporting",
        url="https://www.ic3.gov",
        helpline=None,
        description=(
            "Official US Federal Bureau of Investigation portal for reporting internet-facilitated "
            "criminal activity and cross-border online fraud."
        ),
        when_to_use=(
            "Use if the incident affects US persons, US-based financial institutions, or requires "
            "US federal cybercrime documentation."
        ),
        verified_source="Federal Bureau of Investigation (FBI)",
        verified_date=VERIFIED_DATE,
    ),
]


def get_official_resources() -> List[OfficialResource]:
    """Return curated, verified official cybersecurity reporting resources."""
    return OFFICIAL_RESOURCES
