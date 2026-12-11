<?php
/** Contactos (PT). Proposal by Damiana, Dec 2026. The interest options are sent as typed (the email shows the label). */
return [
    'seo' => [
        'title' => 'Contactos: Agendar uma Conversa | EQ-Training',
        'desc'  => 'Fale connosco sobre formação em Inteligência Emocional, Gestão de Stress ou Gestão de Conflitos para a sua organização. Formulário, e-mail e telefone.',
    ],

    'head' => [
        'k'  => 'Contactos',
        'h1' => 'Vamos conversar sobre os desafios da sua organização?',
        'p'  => [
            'Cada organização tem necessidades, equipas e desafios diferentes. Na EQ-Training, acreditamos que o primeiro passo para desenvolver competências emocionais é compreender o contexto em que serão aplicadas.',
            'Se procura formação em Inteligência Emocional, Gestão de Stress, Gestão de Conflitos ou Liderança com Inteligência Emocional, entre em contacto connosco. Teremos todo o gosto em conhecer os desafios da sua organização e explorar consigo as soluções mais adequadas.',
        ],
    ],

    'form' => [
        'k'        => 'Formulário de Contacto',
        'h'        => 'Fale connosco',
        'p'        => 'Preencha o formulário abaixo e a nossa equipa entrará em contacto para compreender melhor as suas necessidades e esclarecer as suas questões.',
        'name'     => 'Nome',
        'org'      => 'Empresa / Organização',
        'role'     => 'Cargo / Função',
        'email'    => 'E-mail profissional',
        'phone'    => 'Telemóvel',
        'interest' => 'Área de interesse (opcional)',
        'choose'   => 'Selecione uma opção',
        'options'  => [
            'Inteligência Emocional',
            'Gestão de Stress',
            'Gestão de Conflitos',
            'Liderança com Inteligência Emocional',
            'Outra necessidade / Ainda não definida',
        ],
        // Options 0-3 = the 4 programmes (same names as content/courses.php). Option preselected when the visitor arrives from a programme page (?p=id)
        'by_programme' => ['ie' => 0, 'stress' => 1, 'conflict' => 2, 'leadership' => 3],
        'message'  => 'Mensagem',
        'send'     => 'Enviar Pedido de Contacto',
        'ok'       => 'Obrigado pelo seu contacto! Recebemos a sua mensagem e entraremos em contacto consigo assim que possível.',
    ],

    'direct' => [
        'k' => 'Contactos Diretos',
        'h' => 'Prefere falar connosco diretamente?',
        'p' => 'A nossa equipa está disponível para esclarecer dúvidas sobre os programas de formação, metodologias e possibilidades de colaboração.',
        'email' => 'E-mail',
        'phone' => 'Telefone',
    ],
];
