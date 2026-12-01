# Business Rules

These rules are authoritative unless a newer locked product specification explicitly changes them.

## Booking
- One booking is for one court.
- A customer may book multiple hours for the same court.
- Customer cancellation is not available in the system.
- Payment is non-refundable; exceptions are handled by the club/admin outside the normal customer cancellation flow.
- Booking is open until 30 minutes before the start time.
- Booking hold is 30 minutes and starts when the customer proceeds to payment.
- Court count, court names, operating hours, pricing, and peak/off-peak pricing are configurable.
- Initial CV Tennis configuration discussed: 6 courts, 06:00-23:00, 1-hour slots, configurable pricing.

## Customer profile
- LINE Login is the primary login flow.
- Email and phone should come from LINE where available; do not invent duplicate required fields.
- Tennis experience and skill profile are mandatory where the profile flow requires them.
- Occupation English label: Company Employee.

## Multi-partner
- Do not hard-code CV Tennis as the only partner.
- Partner ownership must be respected in data access and admin operations.
- New partner-scoped data should carry a partner/tenant ownership key when applicable.
