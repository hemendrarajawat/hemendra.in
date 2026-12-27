<?xml version="1.0" encoding="utf-8"?>
<xsl:stylesheet version="3.0" xmlns:xsl="http://www.w3.org/1999/XSL/Transform" xmlns:atom="http://www.w3.org/2005/Atom">
<xsl:output method="html" version="1.0" encoding="UTF-8" indent="yes"/>
<xsl:template match="/">
<html lang="en">
<head>
<meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/>
<title><xsl:value-of select="/rss/channel/title"/> · RSS feed</title>
<style>
body{margin:0;background:#fbf7f0;color:#1d1a16;font:17px/1.6 ui-sans-serif,system-ui,-apple-system,'Segoe UI',sans-serif}
main{max-width:46rem;margin:0 auto;padding:2.5rem 1.2rem 4rem}
.note{padding:1rem 1.2rem;border-radius:1rem;background:#fff;border:1px solid #e6dccb}
h1{font-size:2rem;margin:1.6rem 0 .3rem;letter-spacing:-.02em}
a{color:#b03a14;font-weight:650}
.btn{display:inline-block;margin-top:.6rem;padding:.55rem 1.1rem;border-radius:999px;background:#1d1a16;color:#fbf7f0;text-decoration:none}
ul{list-style:none;padding:0;margin:1.6rem 0 0}
li{padding:1.1rem 0;border-top:1px solid #e6dccb}
li h2{font-size:1.2rem;margin:0}
li p{margin:.3rem 0 0;color:#3d372f}
time{font-size:.85rem;color:#5c554a}
</style>
</head>
<body><main>
<p class="note"><strong>This is an RSS feed.</strong> Copy this page's address into a feed reader to follow new notes as they are published. Free, open-source readers include <a href="https://netnewswire.com/" target="_blank" rel="noopener noreferrer">NetNewsWire</a>, <a href="https://github.com/spacecowboy/Feeder" target="_blank" rel="noopener noreferrer">Feeder</a>, <a href="https://hyliu.me/fluent-reader/" target="_blank" rel="noopener noreferrer">Fluent Reader</a> and <a href="https://www.thunderbird.net/" target="_blank" rel="noopener noreferrer">Thunderbird</a>. <a class="btn" href="{/rss/channel/link}">Visit the website</a></p>
<h1><xsl:value-of select="/rss/channel/title"/></h1>
<p><xsl:value-of select="/rss/channel/description"/></p>
<ul>
<xsl:for-each select="/rss/channel/item">
<li><h2><a href="{link}"><xsl:value-of select="title"/></a></h2><time><xsl:value-of select="substring(pubDate,1,16)"/></time><p><xsl:value-of select="description"/></p></li>
</xsl:for-each>
</ul>
</main></body></html>
</xsl:template>
</xsl:stylesheet>
