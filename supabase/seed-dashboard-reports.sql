-- ============================================================
-- Seed: Additional Dashboard Reports / Complaints
-- Purpose: Add 8 more complaint records for dashboard testing
-- Location: Lipa City, Batangas
-- Notes:
-- - Uses valid complaint categories from schema.sql
-- - Uses unique plate numbers
-- - Inserts matching timeline entries
-- ============================================================

WITH inserted AS (
  INSERT INTO public.complaints (
    passenger_name,
    contact_number,
    email,
    incident_date,
    incident_time,
    driver_name,
    driver_contact,
    plate_number,
    route,
    category,
    description,
    status,
    resolution_action,
    resolution_notes,
    rejection_reason,
    created_at
  )
  VALUES
    (
      'Aaron Manalo',
      '09171230001',
      'aaron.manalo1@example.com',
      '2026-04-01',
      '08:15',
      'Rogelio Mendoza',
      '09181230001',
      'BTG-1041',
      'Lipa City Public Market - SM City Lipa, Batangas',
      'Vehicle Condition / Safety',
      'Passenger reported that the tricycle had a damaged side enclosure and unstable braking behavior near the public market terminal in Lipa City.',
      'pending',
      NULL,
      NULL,
      NULL,
      '2026-04-01 08:20:00+08'
    ),
    (
      'John Andrei Agustin',
      '09171230002',
      'john.andrei.agustin1@example.com',
      '2026-04-01',
      '09:40',
      'Mario Salazar',
      '09181230002',
      'BTG-1042',
      'Lipa City Grand Terminal - Robinsons Lipa, Batangas',
      'Reckless Driving',
      'Driver was speeding and weaving through traffic along a busy stretch in Lipa City, causing passengers to worry about their safety.',
      'investigating',
      NULL,
      NULL,
      NULL,
      '2026-04-01 09:45:00+08'
    ),
    (
      'Ian Manimtim',
      '09171230003',
      'ian.manimtim1@example.com',
      '2026-04-02',
      '10:05',
      'Edwin Ramos',
      '09181230003',
      'BTG-1043',
      'Lipa Cathedral - Lipa City Public Market, Batangas',
      'Refusal of Service',
      'Driver refused to take the passenger even though the destination was within the regular service area in Lipa City.',
      'resolved',
      'Written Warning',
      'Officer confirmed the incident and issued a written warning to the driver for refusing a valid passenger trip.',
      NULL,
      '2026-04-02 10:15:00+08'
    ),
    (
      'Aaron Manalo',
      '09171230004',
      'aaron.manalo2@example.com',
      '2026-04-02',
      '13:20',
      'Victor Aquino',
      '09181230004',
      'BTG-1044',
      'SM City Lipa - Lipa Medix, Batangas',
      'Harassment / Misconduct',
      'Driver used rude language during the trip and continued arguing after being asked to stop.',
      'investigating',
      NULL,
      NULL,
      NULL,
      '2026-04-02 13:28:00+08'
    ),
    (
      'John Andrei Agustin',
      '09171230005',
      'john.andrei.agustin2@example.com',
      '2026-04-03',
      '07:55',
      'Arnold de Leon',
      '09181230005',
      'BTG-1045',
      'Lipa City Hall - Fiesta Mall, Batangas',
      'Vehicle Condition / Safety',
      'Passenger reported loose side panels and unusual engine noise during the trip, raising concerns about vehicle roadworthiness.',
      'pending',
      NULL,
      NULL,
      NULL,
      '2026-04-03 08:05:00+08'
    ),
    (
      'Ian Manimtim',
      '09171230006',
      'ian.manimtim2@example.com',
      '2026-04-03',
      '15:10',
      'Ricardo Flores',
      '09181230006',
      'BTG-1046',
      'Lipa Bayan - Lima, Batangas',
      'Refusal of Service',
      'Driver refused to continue the trip after learning the passenger was headed to a nearby destination and told the passenger to wait for another tricycle instead.',
      'investigating',
      NULL,
      NULL,
      NULL,
      '2026-04-03 15:18:00+08'
    ),
    (
      'Aaron Manalo',
      '09171230007',
      'aaron.manalo3@example.com',
      '2026-04-04',
      '11:35',
      'Nestor Garcia',
      '09181230007',
      'BTG-1047',
      'Lipa City Public Market - De La Salle Lipa, Batangas',
      'Reckless Driving',
      'Driver abruptly overtook another tricycle on a narrow road and nearly sideswiped a parked vehicle in Lipa City.',
      'resolved',
      'Mandatory Seminar',
      'Investigation confirmed unsafe driving behavior and the driver was ordered to attend a mandatory road safety seminar.',
      NULL,
      '2026-04-04 11:42:00+08'
    ),
    (
      'John Andrei Agustin',
      '09171230008',
      'john.andrei.agustin3@example.com',
      '2026-04-05',
      '18:05',
      'Danilo Cruz',
      '09181230008',
      'BTG-1048',
      'SM City Lipa - Lipa Cathedral, Batangas',
      'Harassment / Misconduct',
      'Passenger reported that the driver made offensive remarks during the trip and refused to stop immediately when asked.',
      'pending',
      NULL,
      NULL,
      NULL,
      '2026-04-05 18:12:00+08'
    )
  RETURNING id, status, created_at
)
INSERT INTO public.complaint_timeline (complaint_id, step_label, notes, occurred_at)
SELECT
  id,
  'Filed',
  'Complaint submitted for dashboard seed data.',
  created_at
FROM inserted
UNION ALL
SELECT
  id,
  'Under Review',
  'Complaint reviewed by officer.',
  created_at + interval '2 hours'
FROM inserted
WHERE status IN ('investigating', 'resolved')
UNION ALL
SELECT
  id,
  'Investigation',
  'Investigation started by LTO officer.',
  created_at + interval '5 hours'
FROM inserted
WHERE status IN ('investigating', 'resolved')
UNION ALL
SELECT
  id,
  'Resolved',
  'Complaint resolved during seed setup.',
  created_at + interval '1 day'
FROM inserted
WHERE status = 'resolved'
