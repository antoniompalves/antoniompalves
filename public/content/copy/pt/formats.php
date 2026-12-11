<?php
/**
 * The three formats in which every programme runs (PT). Proposal by Damiana, Dec 2026.
 * 'id' is fixed (workshop | training | eq365); 'depth' (1–3) draws the depth bars. Pages that describe a format
 * in their own words (a programme page, A Nossa Abordagem) keep those texts in their own copy file.
 */
return [
    [
        'id'    => 'workshop',
        'name'  => 'Workshop',
        'dur'   => 'Meio dia',
        'depth' => 1,
        'tag'   => 'Sensibilizar, compreender e experimentar.',
        'p'     => [
            'Um formato breve e participativo, orientado para a exploração de conceitos fundamentais e para a realização de exercícios práticos relacionados com o tema.',
        ],
        'fit'   => 'Adequado a organizações que pretendem sensibilizar os participantes para determinada competência emocional e proporcionar uma primeira experiência de aprendizagem.',
    ],
    [
        'id'    => 'training',
        'name'  => 'Formação',
        'dur'   => '1 dia',
        'depth' => 2,
        'tag'   => 'Aprofundar conhecimentos e treinar competências.',
        'p'     => [
            'Um formato que permite aprofundar os principais conceitos e desenvolver atividades práticas, promovendo a reflexão e o treino das competências trabalhadas.',
        ],
        'fit'   => 'Adequado a organizações que procuram uma intervenção formativa mais aprofundada, concentrada num único dia.',
    ],
    [
        'id'    => 'eq365',
        'name'  => 'EQ 365',
        'dur'   => 'Sessões múltiplas com acompanhamento digital',
        'depth' => 3,
        'tag'   => 'Aprender, praticar e acompanhar a evolução ao longo do tempo.',
        'p'     => [
            'Um percurso de desenvolvimento que combina sessões de formação, desafios diários e uma plataforma digital de acompanhamento da aprendizagem.',
            'Entre sessões, os participantes são incentivados a aplicar as competências trabalhadas em situações reais do quotidiano profissional, registando as suas experiências e reflexões.',
            'A plataforma permite acompanhar este percurso e disponibiliza à organização indicadores agregados de participação, assiduidade, adesão aos desafios e evolução das competências avaliadas.',
        ],
        'fit'   => 'Adequado a organizações que procuram um processo de aprendizagem mais prolongado, com oportunidades de prática continuada e acompanhamento estruturado.',
    ],
];
