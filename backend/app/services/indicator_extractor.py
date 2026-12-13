import re
from dataclasses import dataclass, field
from typing import Dict, List, Optional, Set, Tuple

# Deterministic regex patterns for direct evidence extraction (never fetches or visits URLs)
URL_PATTERN = re.compile(
    r"(?:https?://|www\.)[^\s<>\"'()\[\]{}]+",
    re.IGNORECASE,
)
EMAIL_PATTERN = re.compile(
    r"\b[a-zA-Z0-9._%+\-]+@[a-zA-Z0-9.\-]+\.[a-zA-Z]{2,}\b",
)
PHONE_PATTERN = re.compile(
    r"(?<!\w)(?:\+?\d{1,3}[\s\-.]?)?(?:\(?\d{3,5}\)?[\s\-.]?)\d{3,5}[\s\-.]?\d{3,5}(?!\w)",
)

# Sensitive credential / financial terms requiring strict context & negation analysis
CREDENTIAL_KEYWORDS = [
    "one time password",
    "otp",
    "password",
    "pin",
    "cvv",
    "bank account",
    "upi",
    "ओटीपी",
    "पासवर्ड",
]

# General scam/lure keywords
LURE_KEYWORDS = [
    "urgent",
    "immediately",
    "verify your account",
    "account suspended",
    "kyc",
    "click here",
    "limited time",
    "refund",
    "lottery",
    "prize",
    "customs",
    "arrest",
    "legal action",
    "blocked",
    "expire",
    "तुरंत",
    "केवाईसी",
    "खाता बंद",
]

CLAUSE_SPLIT_PATTERN = re.compile(
    r"(?:[.!?\n;]+|\b(?:but|however|although|though|yet|lekin|par|magar)\b|लेकिन|किंतु|पर)",
    re.IGNORECASE,
)

# Patterns indicating the user explicitly denies sharing / exposing a credential
NEGATED_DENIAL_PATTERN = re.compile(
    r"\b(?:did\s+not|didn't|never|not|refused\s+to|declined\s+to|without|avoided|stopped\s+before|no\s+one)\b"
    r".{0,40}\b(?:share|shared|sharing|give|gave|given|send|sent|enter|entered|disclose|disclosed|"
    r"provide|provided|tell|told|submit|submitted|reveal|revealed|ask|asked)\b"
    r"|नहीं\s+(?:दिया|बताया|साझा\s+किया|भेजा)"
    r"|(?:साझा|शेयर)\s+नहीं\s+किया",
    re.IGNORECASE,
)

# Patterns indicating a suspicious caller/message requested or demanded a credential
SUSPICIOUS_REQUEST_PATTERN = re.compile(
    r"\b(?:ask(?:ed|ing)?\s+(?:me\s+)?(?:for|to\s+(?:share|send|enter|provide|give))|"
    r"request(?:ed|ing)?\s+(?:for\s+)?(?:my\s+)?|demand(?:ed|ing)?|told\s+me\s+to\s+(?:share|enter|send|give)|"
    r"share\s+your|enter\s+your|send\s+your|provide\s+your|verify\s+(?:with\s+)?(?:your\s+)?|"
    r"submit\s+your|give\s+your|asking\s+for)\b"
    r"|मांग(?:ा|ी| रहे)|भेजने\s+को\s+कहा|बताने\s+को\s+कहा",
    re.IGNORECASE,
)

# Patterns indicating the user actually disclosed / submitted / shared a credential
EXPOSURE_DISCLOSURE_PATTERN = re.compile(
    r"\b(?:i|we)\s+(?:accidentally\s+|mistakenly\s+|unfortunately\s+|already\s+)?"
    r"(?:shared|gave|sent|entered|submitted|provided|told|disclosed|typed|revealed)\b"
    r"|मैंने\s+(?:अपना\s+)?(?:ओटीपी|पासवर्ड|पिन)?\s*(?:दे\s+दिया|बता\s+दिया|साझा\s+कर\s+दिया|डाल\s+दिया)",
    re.IGNORECASE,
)

GENERAL_NEGATION_PATTERN = re.compile(
    r"\b(?:not|never|no|didn't|did\s+not|wasn't|was\s+not|isn't|is\s+not)\b",
    re.IGNORECASE,
)


@dataclass
class ExtractedObservable:
    indicator_type: str  # url, email, phone, keyword
    value: str
    context_note: str
    context_category: str  # direct_observable, suspicious_request, exposure_disclosure, lure_keyword


@dataclass
class ContextObservation:
    keyword: str
    classification: str  # suspicious_request, exposure_disclosure, negated_denial, neutral_mention
    excerpt: str


@dataclass
class DirectExtractionResult:
    observables: List[ExtractedObservable] = field(default_factory=list)
    context_observations: List[ContextObservation] = field(default_factory=list)


def _clean_match(value: str) -> str:
    return value.strip(".,;:!?\"'()[]<>")


def _contains_keyword(clause_lower: str, kw: str) -> bool:
    if kw.isascii():
        return bool(re.search(rf"(?<!\w){re.escape(kw)}(?!\w)", clause_lower))
    return kw in clause_lower


def _classify_credential_clause(clause: str) -> str:
    """
    Classify a clause mentioning a credential/security keyword into:
    - negated_denial: user explicitly denies sharing or exposing credentials
    - suspicious_request: suspicious sender/caller requested or demanded credentials
    - exposure_disclosure: user discloses that credentials were shared/entered
    - neutral_mention: general mention without request or exposure
    """
    if NEGATED_DENIAL_PATTERN.search(clause):
        return "negated_denial"
    if SUSPICIOUS_REQUEST_PATTERN.search(clause):
        return "suspicious_request"
    if EXPOSURE_DISCLOSURE_PATTERN.search(clause):
        return "exposure_disclosure"
    return "neutral_mention"


def extract_direct_indicators(text: str) -> DirectExtractionResult:
    """
    Deterministically extract URLs, email addresses, phone numbers, and context-aware
    security keywords from submitted text/documents without fabricating or over-flagging
    negated statements.
    """
    result = DirectExtractionResult()
    if not text or not text.strip():
        return result

    seen: Set[Tuple[str, str]] = set()

    for m in URL_PATTERN.findall(text):
        cleaned = _clean_match(m)[:480]
        if len(cleaned) >= 4 and ("url", cleaned) not in seen:
            seen.add(("url", cleaned))
            result.observables.append(
                ExtractedObservable(
                    indicator_type="url",
                    value=cleaned,
                    context_note="URL directly observed in submitted evidence (not fetched or visited).",
                    context_category="direct_observable",
                )
            )

    for m in EMAIL_PATTERN.findall(text):
        cleaned = _clean_match(m).lower()[:320]
        if len(cleaned) >= 5 and ("email", cleaned) not in seen:
            seen.add(("email", cleaned))
            result.observables.append(
                ExtractedObservable(
                    indicator_type="email",
                    value=cleaned,
                    context_note="Email address directly observed in submitted evidence.",
                    context_category="direct_observable",
                )
            )

    for m in PHONE_PATTERN.findall(text):
        cleaned = _clean_match(m)[:40]
        digits = re.sub(r"\D", "", cleaned)
        if 8 <= len(digits) <= 15 and not re.match(r"^\d{4}[-/]\d{2}[-/]\d{2}$", cleaned):
            if ("phone", cleaned) not in seen:
                seen.add(("phone", cleaned))
                result.observables.append(
                    ExtractedObservable(
                        indicator_type="phone",
                        value=cleaned,
                        context_note="Phone number directly observed in submitted evidence.",
                        context_category="direct_observable",
                    )
                )

    clauses = [c.strip() for c in CLAUSE_SPLIT_PATTERN.split(text) if c and c.strip()]
    seen_obs: Set[Tuple[str, str]] = set()

    for clause in clauses:
        clause_lower = clause.lower()
        excerpt = clause[:180]

        # 1. Context-aware credential keywords
        matched_cred_kws: List[str] = []
        for kw in CREDENTIAL_KEYWORDS:
            if _contains_keyword(clause_lower, kw):
                # Avoid double-counting 'password' if 'one time password' matched same position
                if kw == "password" and "one time password" in matched_cred_kws and "password" not in clause_lower.replace("one time password", ""):
                    continue
                matched_cred_kws.append(kw)

        if matched_cred_kws:
            cls = _classify_credential_clause(clause)
            for kw in matched_cred_kws:
                obs_key = (kw, cls)
                if obs_key not in seen_obs:
                    seen_obs.add(obs_key)
                    result.context_observations.append(
                        ContextObservation(keyword=kw, classification=cls, excerpt=excerpt)
                    )

                if cls == "suspicious_request" and ("keyword", kw) not in seen:
                    seen.add(("keyword", kw))
                    result.observables.append(
                        ExtractedObservable(
                            indicator_type="keyword",
                            value=kw,
                            context_note=f"Suspicious message/caller requested '{kw}' (no user disclosure detected in this clause).",
                            context_category="suspicious_request",
                        )
                    )
                elif cls == "exposure_disclosure" and ("keyword", kw) not in seen:
                    seen.add(("keyword", kw))
                    result.observables.append(
                        ExtractedObservable(
                            indicator_type="keyword",
                            value=kw,
                            context_note=f"Potential credential exposure disclosed involving '{kw}'.",
                            context_category="exposure_disclosure",
                        )
                    )
                # negated_denial and neutral_mention are NOT added as suspicious/exposed indicators

        # 2. Lure / urgency keywords (skip if directly negated in clause)
        for kw in LURE_KEYWORDS:
            if _contains_keyword(clause_lower, kw):
                if GENERAL_NEGATION_PATTERN.search(clause) and not SUSPICIOUS_REQUEST_PATTERN.search(clause):
                    continue
                if ("keyword", kw) not in seen:
                    seen.add(("keyword", kw))
                    result.observables.append(
                        ExtractedObservable(
                            indicator_type="keyword",
                            value=kw,
                            context_note="Urgency, coercion, or lure keyword observed in submitted evidence.",
                            context_category="lure_keyword",
                        )
                    )

    return result
