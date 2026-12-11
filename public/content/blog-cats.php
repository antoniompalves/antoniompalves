<?php
/**
 * Blog categories (proposal by Damiana, Dec 2026), in the order shown in the blog filter and menu.
 * Keys of 'cats' are the PT names stored in each post's 'cat'. 'featured' lists the three posts highlighted on the blog and home page
 * (PT slugs) until they are chosen in the back-office (/admin/), which then takes over.
 */
return [
    'featured' => ['lideranca-em-tempos-de-mudanca', 'seguranca-psicologica-nas-equipas', 'formacao-inteligencia-emocional-empresas'],

    'cats' => [
    'Inteligência Emocional no Trabalho' => [
        'slug'  => ['pt' => 'inteligencia-emocional-no-trabalho', 'en' => 'emotional-intelligence-at-work'],
        'label' => ['pt' => 'Inteligência Emocional no Trabalho', 'en' => 'Emotional Intelligence at Work'],
    ],
    'Liderança e Equipas' => [
        'slug'  => ['pt' => 'lideranca-e-equipas', 'en' => 'leadership-and-teams'],
        'label' => ['pt' => 'Liderança e Equipas', 'en' => 'Leadership and Teams'],
    ],
    'Stress e Bem-Estar' => [
        'slug'  => ['pt' => 'stress-e-bem-estar', 'en' => 'stress-and-wellbeing'],
        'label' => ['pt' => 'Stress e Bem-Estar', 'en' => 'Stress and Wellbeing'],
    ],
    'Comunicação e Conflitos' => [
        'slug'  => ['pt' => 'comunicacao-e-conflitos', 'en' => 'communication-and-conflict'],
        'label' => ['pt' => 'Comunicação e Conflitos', 'en' => 'Communication and Conflict'],
    ],
    'Cultura e Desenvolvimento Organizacional' => [
        'slug'  => ['pt' => 'cultura-e-desenvolvimento-organizacional', 'en' => 'culture-and-organisational-development'],
        'label' => ['pt' => 'Cultura e Desenvolvimento Organizacional', 'en' => 'Culture and Organisational Development'],
    ],
    ],
];
