<?php
/**
 * Programmes: list page (EN copy of pt/programmes.php). The three formats come from formats.php.
 * Section heads: 'k' short label (eyebrow), 'h' title, 'sub' optional subtitle.
 */
return [
    'seo' => [
        'title' => 'Emotional Intelligence Training Programmes | EQ-Training',
        'desc'  => 'Four programmes for organisations (Emotional Intelligence, Stress Management, Conflict Management, Leadership): half-day workshop, 1-day training or EQ 365.',
    ],

    'hero' => [
        'k'  => 'Programmes',
        'h1' => 'Emotional Intelligence training for the challenges organisations face',
        'p'  => [
            'Every organisation faces its own challenges in the way people communicate, lead, collaborate and respond to pressure.',
            'At EQ-Training, we develop Emotional Intelligence training programmes that help leaders and teams to build emotional and behavioural skills relevant to their professional context.',
            'We combine a scientific foundation, practical learning and different levels of depth, aiming to create opportunities for the knowledge gained to be applied in the day-to-day life of organisations.',
        ],
        'img_alt' => 'Emotional Intelligence training session at a company',
    ],

    'list' => [
        'k'     => 'Our programmes',
        'h'     => 'Developing emotional skills where they make a difference',
        'p'     => 'We offer four training areas, each focused on different challenges in the organisational context.',
        // Per programme id: two paragraphs (context, what the programme develops)
        'items' => [
            'ie' => [
                'Emotional Intelligence involves abilities that allow us to recognise, understand and regulate our own emotions, as well as to recognise and understand the emotions of others.',
                'This programme aims to develop skills such as emotional self-awareness, emotional regulation, empathy and interpersonal relationships, helping participants to deal more consciously with the emotional challenges of everyday working life.',
            ],
            'stress' => [
                'Pressure, high demands and uncertainty are part of many professional realities. How we deal with these situations influences our wellbeing, our behaviour and our ability to respond.',
                'This programme aims to develop the skills to recognise signs of stress, understand emotional responses to pressure and use emotional management strategies suited to demanding situations.',
            ],
            'conflict' => [
                'Disagreements are a natural part of professional relationships. How they are handled influences communication, collaboration and the quality of relationships between people and teams.',
                'This programme aims to develop skills in communication, listening, emotional regulation and managing disagreement, helping participants to approach tense situations and difficult conversations in a more aware and constructive way.',
            ],
            'leadership' => [
                'Leading involves making decisions, communicating, managing expectations and supporting people in contexts that are often demanding. Emotional skills influence how leaders respond to these challenges and how they relate to their teams.',
                'This programme aims to develop self-awareness, emotional regulation, empathy and communication skills applied to leadership, encouraging more mindful management of relationships, decisions and team challenges.',
            ],
        ],
        'cta'   => 'Explore the Programme',
    ],

    'formats' => [
        'k'   => 'Formats',
        'h'   => 'Three formats for different learning needs',
        'sub' => 'Choose the level of depth that best suits your organisation',
        'p'   => 'We recognise that organisations have different objectives, needs and availability. That is why our four programmes can be delivered in three formats, so that the intervention can be adjusted to the context and to the development objectives.',
        'cta' => 'Discover Our Approach',
    ],

    'skills' => [
        'k'     => 'Skills',
        'h'     => 'Which skills can we help to develop?',
        'sub'   => 'Emotional skills for the challenges of everyday working life',
        'p'     => [
            'Emotional Intelligence involves a range of interrelated skills that influence how people act in the workplace.',
            'Through our programmes, we aim to develop skills such as:',
        ],
        'items' => [
            ['eye', 'Emotional self-awareness', 'Recognising emotions, understanding reaction patterns and identifying the factors that influence behaviour.'],
            ['shield', 'Emotional regulation', 'Developing strategies to deal with difficult emotions, pressure, frustration and uncertainty.'],
            ['heart', 'Empathy and interpersonal understanding', 'Recognising different perspectives and better understanding the emotions and needs of others.'],
            ['chat', 'Communication and feedback', 'Expressing ideas, needs and boundaries more clearly, encouraging more constructive professional conversations.'],
            ['compass', 'Conflict management', 'Dealing with disagreements and tense situations, looking for responses that encourage dialogue and collaboration.'],
            ['users', 'Emotionally intelligent leadership', 'Developing greater awareness of the impact of emotions on leadership, decision-making and relationships with teams.'],
        ],
    ],

    'adapted' => [
        'k'   => 'Tailoring',
        'h'   => 'Programmes tailored to your organisation’s reality',
        'sub' => 'We start by understanding the challenges you want to address',
        'p'   => [
            'Different organisations may face similar challenges yet need different responses.',
            'At EQ-Training, we seek to understand the context, objectives and priority skills before recommending a programme and the most suitable format.',
            'Whatever the format, we favour a scientifically grounded approach, with content relevant to the professional context and opportunities for reflection and practical learning.',
            'For organisations looking for a longer development journey, EQ 365 adds multiple sessions, daily challenges and digital follow-up.',
            'Through the platform, participants can track their individual progress, while the organisation has access to aggregated indicators showing participation and how perceptions of the assessed emotional skills evolve.',
        ],
        'cta' => 'Discover Our Approach',
    ],

    'cta' => [
        'h'    => 'Shall we identify the right programme for your organisation?',
        'p'    => [
            'Developing emotional skills starts with understanding each team’s needs and the challenges to be addressed.',
            'If you are looking for training in Emotional Intelligence, Stress Management, Conflict Management or Leadership with Emotional Intelligence, we would be glad to learn about your organisation and explore with you the programme and format best suited to your objectives.',
        ],
        'cta1' => 'Book a Conversation',
    ],
];
