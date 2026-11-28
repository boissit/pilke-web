import os
import secrets
from datetime import datetime
from zoneinfo import ZoneInfo

from django.utils.timezone import now

from treffit_backend.dates.matching.selection import offerable_cards, write_platter
from treffit_backend.identity.models import UserVerification
from treffit_backend.identity.providers.base import SubjectKind
from treffit_backend.testers.services.forcing import force_agreed_date
from treffit_backend.mocks.data import venues as fixture_venues
from treffit_backend.users.models import User
from treffit_backend.venues.models import Venue

SCENARIO = os.environ["SCENARIO"]
HKI = ZoneInfo("Europe/Helsinki")
viewer = User.objects.get(nickname="Vieno")


def verify(user):
    UserVerification.objects.update_or_create(
        user=user,
        defaults=dict(
            verified_at=now(),
            provider="didit",
            is_adult=True,
            identity_hash=secrets.token_bytes(32),
            hash_key_id="dev",
            subject_kind=SubjectKind.PROVIDER_SUB,
            badge_removed_at=None,
        ),
    )


if SCENARIO == "catalogue":
    # Production holds the catalogue alone: the fixture's five, which `seed_venues`
    # keeps where DEBUG is on, go, so the platter offers what the launch app offers.
    print("deleted", Venue.objects.filter(name__in=[v["name"] for v in fixture_venues]).delete())

if SCENARIO == "verify":
    # Everybody in the cast verified, so any platter shows three badges.
    for user in User.objects.exclude(pk=1):
        verify(user)
    print("verified", UserVerification.objects.count())

if SCENARIO == "platter":
    # The fan's three, in its order, each card with what a draw would offer the pair:
    # the real funnel's venues and hours, without the draw's ranking or its price.
    cast = [User.objects.get(nickname=n) for n in ("Arttu", "Veeti", "Veera")]
    cards = offerable_cards(viewer, User.objects.filter(pk__in=[u.pk for u in cast]))
    missing = [u.nickname for u in cast if u.pk not in cards.askable]
    assert not missing, f"no card for {missing}"
    # Arttu's pair also has Hietaniemen hautausmaa, a cemetery: true, and not the
    # place a front page shows a first date at. His card keeps the other three.
    cemetery = Venue.objects.get(name="Hietaniemen hautausmaa").pk
    cards.venues[cast[0].pk] = [pk for pk in cards.venues[cast[0].pk] if pk != cemetery]
    scores = {u.pk: float(len(cast) - rank) for rank, u in enumerate(cast)}
    print(write_platter(viewer, cast, cards.venues, cards.stretches, scores))

if SCENARIO == "dates":
    riikka = User.objects.get(nickname="Riikka")
    henri = User.objects.get(nickname="Henri")
    garden = Venue.objects.get(name="Kaisaniemen kasvitieteellinen puutarha")
    roasberg = Venue.objects.get(name="Roasberg Mikonkatu")
    print(force_agreed_date(riikka, viewer, [garden], [datetime(2026, 12, 12, 13, tzinfo=HKI)], notify=False))
    print(force_agreed_date(henri, viewer, [roasberg], [datetime(2026, 12, 11, 17, tzinfo=HKI)], notify=False))

if SCENARIO.startswith("lang-"):
    viewer.language = SCENARIO[5:]
    viewer.save(update_fields=["language"])
    print("language", viewer.language)
