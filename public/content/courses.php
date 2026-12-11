<?php
/**
 * Programme catalogue: the four programmes (proposal by Damiana, Dec 2026). Each text field is ['pt' => ..., 'en' => ...].
 * The page copy of each programme is in content/copy/{lang}/programme-{id}.php (templates/course.php lays it out).
 * 'detail' => true: the programme has its own page. 'listed' => false would keep an entry out of grids, menus and forms.
 * 'cover' is a path under assets/img/ without extension.
 */
return [
    [
        'id' => 'ie', 'detail' => true, 'icon' => 'heart', 'cover' => 'programmes/inteligencia-emocional',
        'slug'  => ['pt' => 'inteligencia-emocional', 'en' => 'emotional-intelligence'],
        'title' => ['pt' => 'Inteligência Emocional', 'en' => 'Emotional Intelligence'],
        'short' => ['pt' => 'Inteligência Emocional', 'en' => 'Emotional Intelligence'],
        'excerpt' => [
            'pt' => 'Desenvolvimento de competências para reconhecer, compreender e regular emoções, promovendo uma maior autoconsciência, empatia e capacidade de resposta aos desafios do quotidiano profissional.',
            'en' => 'Developing the skills to recognise, understand and regulate emotions, building greater self-awareness, empathy and the ability to respond to the challenges of everyday working life.',
        ],
        'meta_desc' => [
            'pt' => 'Programa de Inteligência Emocional para empresas: autoconsciência, regulação emocional, empatia e relações interpessoais, em workshop, formação de 1 dia ou EQ 365.',
            'en' => 'Emotional Intelligence programme for organisations: self-awareness, emotional regulation, empathy and relationships, as a workshop, one-day training or EQ 365.',
        ],
    ],
    [
        'id' => 'stress', 'detail' => true, 'icon' => 'shield', 'cover' => 'programmes/stress',
        'slug'  => ['pt' => 'gestao-de-stress', 'en' => 'stress-management'],
        'title' => ['pt' => 'Gestão de Stress', 'en' => 'Stress Management'],
        'short' => ['pt' => 'Gestão de Stress', 'en' => 'Stress Management'],
        'excerpt' => [
            'pt' => 'Desenvolvimento de competências para reconhecer os sinais de stress, compreender as respostas emocionais à pressão e aplicar estratégias de gestão emocional perante situações exigentes e de incerteza.',
            'en' => 'Developing the skills to recognise the signs of stress, understand emotional responses to pressure and apply emotional management strategies in demanding and uncertain situations.',
        ],
        'meta_desc' => [
            'pt' => 'Programa de Gestão de Stress para empresas: compreender o stress, estilos de coping, mindset do stress e regulação emocional. Workshop, formação ou EQ 365.',
            'en' => 'Stress Management programme for organisations: understanding stress, coping styles, stress mindset and emotional regulation. Workshop, training or EQ 365.',
        ],
    ],
    [
        'id' => 'conflict', 'detail' => true, 'icon' => 'compass', 'cover' => 'programmes/conflitos',
        'slug'  => ['pt' => 'gestao-de-conflitos', 'en' => 'conflict-management'],
        'title' => ['pt' => 'Gestão de Conflitos', 'en' => 'Conflict Management'],
        'short' => ['pt' => 'Gestão de Conflitos', 'en' => 'Conflict Management'],
        'excerpt' => [
            'pt' => 'Desenvolvimento de competências de comunicação, escuta e regulação emocional para gerir desacordos, abordar conversas difíceis e lidar com situações de tensão de forma construtiva.',
            'en' => 'Developing communication, listening and emotional regulation skills to manage disagreements, handle difficult conversations and deal with tense situations constructively.',
        ],
        'meta_desc' => [
            'pt' => 'Programa de Gestão de Conflitos para empresas: origem dos conflitos, cinco estratégias, negociação de Harvard e comportamentos difíceis. Workshop, formação ou EQ 365.',
            'en' => 'Conflict Management programme for organisations: where conflict comes from, five strategies, Harvard negotiation and difficult behaviour. Workshop, training or EQ 365.',
        ],
    ],
    [
        'id' => 'leadership', 'detail' => true, 'icon' => 'users', 'cover' => 'photos/stage-keynote',
        'slug'  => ['pt' => 'lideranca-com-inteligencia-emocional', 'en' => 'emotionally-intelligent-leadership'],
        'title' => ['pt' => 'Liderança com Inteligência Emocional', 'en' => 'Leadership with Emotional Intelligence'],
        'short' => ['pt' => 'Liderança com Inteligência Emocional', 'en' => 'Leadership with Emotional Intelligence'],
        'excerpt' => [
            'pt' => 'Desenvolvimento de competências emocionais aplicadas à liderança, com foco na autoconsciência, gestão emocional, comunicação, tomada de decisão e construção de relações de confiança com as equipas.',
            'en' => 'Developing emotional skills applied to leadership, focusing on self-awareness, emotional management, communication, decision-making and building relationships of trust with teams.',
        ],
        'meta_desc' => [
            'pt' => 'Programa de Liderança com Inteligência Emocional: autoconsciência, regulação emocional, stress, empatia, conflitos e comunicação assertiva para quem lidera equipas.',
            'en' => 'Leadership with Emotional Intelligence programme: self-awareness, emotional regulation, stress, empathy, conflict and assertive communication for people who lead teams.',
        ],
    ],
];
