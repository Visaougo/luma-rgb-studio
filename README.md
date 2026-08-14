# Luma RGB Studio

![Windows](https://img.shields.io/badge/Windows-0078D6?logo=windows&logoColor=white)
![Electron](https://img.shields.io/badge/Electron-191970?logo=electron&logoColor=white)
![React](https://img.shields.io/badge/React-20232A?logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)

> Aplicativo desktop para Windows que centraliza o controle de iluminação RGB e ARGB.

O Luma RGB Studio reúne ajustes de cor, efeitos e perfis de iluminação em uma interface simples. O projeto combina Electron, React e integração nativa para conversar com dispositivos e controladoras compatíveis.

## Recursos

- Controle de cor, brilho, velocidade e efeitos de iluminação
- Perfis para salvar e reaplicar configurações
- Descoberta de dispositivos pela integração com OpenRGB
- Integração nativa para dispositivos compatíveis, incluindo o Attack Shark K86
- Interface desktop responsiva para gerenciamento de zonas RGB/ARGB

## Tecnologias

- Electron
- React + TypeScript
- Vite
- OpenRGB e integração HID nativa para Windows

## Executar localmente

```bash
npm install
npm run dev
```

Para abrir a versão de produção localmente:

```bash
npm run build
npm run start
```

## Gerar instalador do Windows

```bash
npm run dist:win
```

Os instaladores gerados ficam fora do versionamento. Eles podem ser publicados como assets em uma GitHub Release.

## Compatibilidade

O funcionamento com hardware depende de suporte do dispositivo, do OpenRGB ou do protocolo do fabricante. Teste sempre os comandos em seu próprio equipamento antes de usar em produção.

## Licença

Este projeto é disponibilizado sob a licença MIT.
