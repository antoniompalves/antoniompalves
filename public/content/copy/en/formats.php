<?php
/**
 * The three formats in which every programme runs (EN). Proposal by Damiana, Dec 2026.
 * 'id' is fixed (workshop | training | eq365); 'depth' (1–3) draws the depth bars. Pages that describe a format
 * in their own words (a programme page, Our Approach) keep those texts in their own copy file.
 */
return [
    [
        'id'    => 'workshop',
        'name'  => 'Workshop',
        'dur'   => 'Half day',
        'depth' => 1,
        'tag'   => 'Raise awareness, understand and experiment.',
        'p'     => [
            'A short, participatory format focused on exploring key concepts and carrying out practical exercises related to the topic.',
        ],
        'fit'   => 'Suited to organisations that want to raise participants’ awareness of a particular emotional competency and offer them a first learning experience.',
    ],
    [
        'id'    => 'training',
        'name'  => 'Training',
        'dur'   => '1 day',
        'depth' => 2,
        'tag'   => 'Deepen knowledge and practise competencies.',
        'p'     => [
            'A format that allows the main concepts to be explored in greater depth through practical activities, encouraging reflection and the practice of the competencies covered.',
        ],
        'fit'   => 'Suited to organisations looking for a more in-depth training intervention, concentrated into a single day.',
    ],
    [
        'id'    => 'eq365',
        'name'  => 'EQ 365',
        'dur'   => 'Multiple sessions with digital follow-up',
        'depth' => 3,
        'tag'   => 'Learn, practise and track progress over time.',
        'p'     => [
            'A development pathway that combines training sessions, daily challenges and a digital platform for following up on learning.',
            'Between sessions, participants are encouraged to apply the competencies covered in real situations in their everyday working life, recording their experiences and reflections.',
            'The platform makes it possible to follow this pathway and gives the organisation aggregate indicators of participation, attendance, engagement with the challenges and progress in the competencies assessed.',
        ],
        'fit'   => 'Suited to organisations looking for a longer learning process, with opportunities for continued practice and structured follow-up.',
    ],
];
