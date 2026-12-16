"""Bons de livraison et factures de test pour outils/robot.py (générés avec reportlab, aucune donnée réelle)."""
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
W, H = A4
# catalogue fixe utilisé pendant ce test (indépendant du catalogue réel de la brasserie)
CATALOGUE = {'grains': ['Vienna - Best', 'Munich - Best', 'Caramunich Type 2 - Weyermann', "Flocons d'avoine - Brewpark", 'Crystal 150 - Crisp', 'Crystal 400 - Crisp',
                        'Finest Maris Otter - Crisp', 'Chocolate - Crisp', 'Torrefied Wheat - Crisp', 'Rye Malt - Crisp'],
             'houblons': ['Citra T90', 'Mosaic T90', 'Nelson Sauvin T90', 'Cryo Citra', 'Cryo Mosaic', 'Simcoe T90'],
             'levures': ['Abbaye - Lallemand', 'Verdant IPA - Lallemand'], 'autres': []}
def doc(path, head, cols, rows, foot, pages=1):
    c=canvas.Canvas(path,pagesize=A4); per=max(1,-(-len(rows)//pages))
    for p in range(pages):
        y=H-50; c.setFont('Helvetica-Bold',13)
        for i,l in enumerate(head):
            if isinstance(l,tuple): c.setFont('Helvetica',9); c.drawString(l[0],y,l[1]); 
            else: c.drawString(40,y,l); y-=16; c.setFont('Helvetica',10)
        y-=10; c.setFont('Helvetica-Bold',9)
        for x,t,al in cols: (c.drawRightString if al=='r' else c.drawString)(x,y,t)
        y-=4; c.line(40,y,W-40,y); y-=14; c.setFont('Helvetica',9)
        for r in rows[p*per:(p+1)*per]:
            for k,(x,t,al) in enumerate(cols):
                v=r[k] if k<len(r) else ''
                if isinstance(v,list):
                    for j,vv in enumerate(v): (c.drawRightString if al=='r' else c.drawString)(x,y-12*j,vv)
                elif v: (c.drawRightString if al=='r' else c.drawString)(x,y,v)
            y-=12*max(len(v) if isinstance(v,list) else 1 for v in r)+6
        if p==pages-1:
            y-=10
            for l in foot: c.drawRightString(W-40,y,l); y-=14
        c.drawString(40,30,f'SIRET 123 456 789 00012 - TVA FR12345678901 - Page {p+1}/{pages}'); c.showPage()
    c.save()

def generer(D):
    T = {}
    # D1 : BL malterie, tableau, sacs de 25 kg, désignation sur 2 lignes, article inconnu
    doc(D+'/d1_bl_malterie.pdf',
     ['BREWPARK SAS','Zone artisanale des Malteurs - 21000 Dijon','BON DE LIVRAISON N° BL-2026-1187','Date : 14/12/2026','Date de commande : 02/12/2026','Livré à : Independent Beer Co','12 rue des Brasseurs 21000 Dijon'],
     [(40,'Code','l'),(95,'Désignation','l'),(320,'N° lot','l'),(400,'DDM','l'),(490,'Qté','r'),(505,'Unité','l')],
     [['10023','MALT VIENNA BEST SAC 25KG','L26-3341','11/2027','40','SAC'],
      ['10088','MALT MUNICH BEST 25 KG','2611204','09/2027','8','SAC'],
      ['10140','CARAMUNICH TYPE III 25 KG','26-778','10/2027','2','SAC'],
      ['10211',["FLOCONS D'AVOINE",'BREWPARK SAC 20KG'],'FA2611','03/2027','3','SAC'],
      ['10302','CRYSTAL 150 CRISP 25KG','C150-0921','08/2027','1','SAC']],
     [])
    T['d1_bl_malterie.pdf']=dict(kind='bl',fourn='BREWPARK SAS',d='2026-12-14',ref='BL-2026-1187',lignes=[
     dict(n='Vienna - Best',q=1000,lot='L26-3341',ddm='11/2027'),dict(n='Munich - Best',q=200,lot='2611204',ddm='09/2027'),
     dict(n=None,q=50,lot='26-778',ddm='10/2027'),dict(n="Flocons d'avoine - Brewpark",q=60,lot='FA2611',ddm='03/2027'),
     dict(n='Crystal 150 - Crisp',q=25,lot='C150-0921',ddm='08/2027')])
    # D2 : facture houblons, prix, total HT, échéance (piège de date)
    doc(D+'/d2_facture_houblons.pdf',
     ['HOPSTEINER FRANCE SARL','8 rue du Houblon 67000 Strasbourg','FACTURE N° FA26-00412','Date de facture : 10/12/2026','Échéance : 09/01/2027','Facturé à : Independent Beer Co - Dijon'],
     [(40,'Réf.','l'),(95,'Désignation','l'),(330,'Qté','r'),(345,'Unité','l'),(450,'PU HT','r'),(545,'Montant HT','r')],
     [['H-CIT90','Citra T90 récolte 2025','5','kg','28,50','142,50'],['H-MOS90','Mosaic T90 récolte 2025','10','kg','27,90','279,00'],
      ['H-NEL90','Nelson Sauvin T90','2,5','kg','41,00','102,50'],['H-CRY','Cryo Citra','1','kg','62,00','62,00']],
     ['Total HT : 586,00 €','TVA 20 % : 117,20 €','Total TTC : 703,20 €'])
    T['d2_facture_houblons.pdf']=dict(kind='facture',fourn='HOPSTEINER FRANCE SARL',d='2026-12-10',ref='FA26-00412',totalHT=586.0,lignes=[
     dict(n='Citra T90',q=5,pu=28.5),dict(n='Mosaic T90',q=10,pu=27.9),dict(n='Nelson Sauvin T90',q=2.5,pu=41.0),dict(n='Cryo Citra',q=1,pu=62.0)])
    # D3 : facture en anglais, levures, lot et BBD sous la ligne
    doc(D+'/d3_invoice_yeast.pdf',
     ['LALLEMAND BREWING','INVOICE No. INV-77821','Invoice date: 08/12/2026','Bill to: Independent Beer Co'],
     [(40,'Description','l'),(360,'Qty','r'),(450,'Unit Price','r'),(545,'Amount','r')],
     [[['Abbaye - Lallemand 500 g','Lot: 4471230 BBD: 06/2028'],'4','72.00','288.00'],[['Verdant IPA - Lallemand 500 g','Lot: 4479911 BBD: 03/2028'],'2','79.50','159.00']],
     ['Subtotal: 447.00 EUR','VAT 20%: 89.40','Total: 536.40 EUR'])
    T['d3_invoice_yeast.pdf']=dict(kind='facture',fourn='LALLEMAND BREWING',d='2026-12-08',ref='INV-77821',totalHT=447.0,lignes=[
     dict(n='Abbaye - Lallemand',q=4,pu=72.0,lot='4471230',ddm='06/2028'),dict(n='Verdant IPA - Lallemand',q=2,pu=79.5,lot='4479911',ddm='03/2028')])
    # D4 : BL sans tableau (texte libre, comme une photo mal cadrée)
    c=canvas.Canvas(D+'/d4_bl_texte_libre.pdf',pagesize=A4); y=H-50
    for l in ['Yakima Chief Hops Europe','Bon de livraison BL 88412 du 11/12/2026','Destinataire : Independent Beer Co Dijon','','Citra T90 2 x 5 kg lot YCH-2025-114 DDM 12/2028','Cryo Mosaic 4 x 1 kg lot CM25-88 DDM 10/2028','Simcoe T90 3 x 5 kg lot S25-019','DDM 11/2028','','Merci de votre confiance']:
        c.drawString(50,y,l); y-=18
    c.save()
    T['d4_bl_texte_libre.pdf']=dict(kind='bl',fourn='Yakima Chief Hops Europe',d='2026-12-11',ref='88412',lignes=[
     dict(n='Citra T90',q=10,lot='YCH-2025-114',ddm='12/2028'),dict(n='Cryo Mosaic',q=4,lot='CM25-88',ddm='10/2028'),dict(n='Simcoe T90',q=15,lot='S25-019',ddm='11/2028')])
    # D5 : BL sur 2 pages, en-tête répété
    doc(D+'/d5_bl_2pages.pdf',
     ['CRISP MALT LTD','Delivery note / Bon de livraison N° DN-55120','Date : 09/12/2026','Deliver to: Independent Beer Co'],
     [(40,'Product','l'),(300,'Lot number','l'),(400,'Best before','l'),(490,'Qty','r'),(505,'Unit','l')],
     [['Finest Maris Otter 25kg','MO-2611','12/2027','20','sacs'],['Chocolate Malt Crisp 25kg','CH-0412','12/2027','1','sacs'],['Torrefied Wheat 25kg','TW-118','11/2027','4','sacs'],['Rye Malt 25kg','RY-77','10/2027','2','sacs']],
     [],pages=2)
    T['d5_bl_2pages.pdf']=dict(kind='bl',fourn='CRISP MALT LTD',d='2026-12-09',ref='DN-55120',lignes=[
     dict(n='Finest Maris Otter - Crisp',q=500,lot='MO-2611',ddm='12/2027'),dict(n='Chocolate - Crisp',q=25,lot='CH-0412',ddm='12/2027'),dict(n='Torrefied Wheat - Crisp',q=100,lot='TW-118',ddm='11/2027'),dict(n='Rye Malt - Crisp',q=50,lot='RY-77',ddm='10/2027')])

    return T
