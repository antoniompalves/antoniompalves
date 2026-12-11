<?php
/** Contact (EN). Proposal by Damiana, Dec 2026. The interest options are sent as typed (the email shows the label). */
return [
    'seo' => [
        'title' => 'Contact: Book a Conversation | EQ-Training',
        'desc'  => 'Talk to us about Emotional Intelligence, Stress Management or Conflict Management training for your organisation. Form, email and phone.',
    ],

    'head' => [
        'k'  => 'Contact',
        'h1' => 'Shall we talk about your organisation’s challenges?',
        'p'  => [
            'Every organisation has different needs, teams and challenges. At EQ-Training, we believe that the first step in developing emotional competencies is to understand the context in which they will be applied.',
            'If you are looking for training in Emotional Intelligence, Stress Management, Conflict Management or Leadership with Emotional Intelligence, please get in touch. We would be delighted to learn about your organisation’s challenges and explore the most suitable solutions with you.',
        ],
    ],

    'form' => [
        'k'        => 'Contact Form',
        'h'        => 'Talk to us',
        'p'        => 'Fill in the form below and our team will get in touch to better understand your needs and answer any questions you may have.',
        'name'     => 'Name',
        'org'      => 'Company / Organisation',
        'role'     => 'Job title / Role',
        'email'    => 'Work email',
        'phone'    => 'Mobile',
        'interest' => 'Area of interest (optional)',
        'choose'   => 'Select an option',
        'options'  => [
            'Emotional Intelligence',
            'Stress Management',
            'Conflict Management',
            'Leadership with Emotional Intelligence',
            'Other need / Not yet defined',
        ],
        // Options 0-3 = the 4 programmes (same names as content/courses.php). Option preselected when the visitor arrives from a programme page (?p=id)
        'by_programme' => ['ie' => 0, 'stress' => 1, 'conflict' => 2, 'leadership' => 3],
        'message'  => 'Message',
        'send'     => 'Send Contact Request',
        'ok'       => 'Thank you for getting in touch! We have received your message and will contact you as soon as possible.',
    ],

    'direct' => [
        'k' => 'Direct Contact',
        'h' => 'Would you rather speak to us directly?',
        'p' => 'Our team is available to answer questions about our training programmes, methods and possible ways of working together.',
        'email' => 'Email',
        'phone' => 'Phone',
    ],
];
