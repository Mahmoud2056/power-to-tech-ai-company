import hashlib
import sqlite3
import unittest
from pathlib import Path
from app.security import check_contact_eligibility

class VerifiedContactTest(unittest.TestCase):
    def setUp(self):
        self.conn = sqlite3.connect(":memory:")
        self.addCleanup(self.conn.close)
        self.conn.row_factory = sqlite3.Row
        self.conn.execute("CREATE TABLE leads(id TEXT PRIMARY KEY)")
        self.conn.execute("INSERT INTO leads VALUES ('synthetic-id')")
        self.conn.executescript((Path(__file__).resolve().parents[1] / 'migrations/003_verified_contact_permissions.sql').read_text())
        self.lead = dict(id='synthetic-id', suppressed=0, consent_status='inbound_inquiry',
                         contact_channel='messenger', contact_value='fixture-recipient', contact_eligible=1)
        self.now = 1796460000000

    def outcome(self, lead=None, channel='messenger', purpose='inquiry_reply', now=None):
        return check_contact_eligibility(lead or self.lead, channel, purpose=purpose,
                                         now_ms=self.now if now is None else now, conn=self.conn)

    def test_verified_inquiry_cannot_be_reused_to_market_or_change_recipient_or_channel(self):
        self.assertFalse(self.outcome()[0])
        digest = hashlib.sha256(b'messenger\x00fixture-recipient').hexdigest()
        self.conn.execute("INSERT INTO verified_contact_permissions VALUES (?,?,?,?,?,?,?,?,NULL)",
                          ('synthetic-id','messenger','inquiry_reply',digest,'verified_inbound','fixture-proof',self.now-500,self.now+90000000))
        self.assertTrue(self.outcome()[0])
        self.assertFalse(self.outcome(purpose='marketing')[0])
        self.assertFalse(self.outcome(channel='whatsapp')[0])
        self.assertFalse(self.outcome(lead={**self.lead,'contact_value':'another-recipient'})[0])
        self.assertFalse(self.outcome(now=self.now+86400000)[0])
        self.assertFalse(self.outcome(lead={**self.lead,'consent_status':'opted_out'})[0])
        self.conn.execute('UPDATE verified_contact_permissions SET withdrawn_ms=?',(self.now,))
        self.assertFalse(self.outcome()[0])

    def test_crm_flags_cannot_manufacture_marketing_permission(self):
        self.assertFalse(self.outcome(lead={**self.lead,'consent_status':'opted_in'},purpose='marketing')[0])
        self.assertFalse(self.outcome(lead={**self.lead,'consent_status':'public_business_inquiry_pending_approval'})[0])

if __name__ == '__main__':
    unittest.main()
