/*
	Generate the terminal classes for Imogene.
 */

import java.io.*;

public class CXYGen {

	public CXYGen () {
	}
	
	final static int C = 0;
	final static int X = 1;
	final static int Y = 2;
	final static int R = 0;
	final static int G = 1;
	final static int B = 2;
	final static byte[] CXY = { 'C', 'X', 'Y' };
	final static byte[] RGB = { 'r', 'g', 'b' };
	final static String[] ConstNames = { "_rk", "_gk", "_bk" };
	final static String dir = 
	    "D:\\Imogene\\version 2.0\\vcafe-awt\\imogene\\genepool";
	    // "D:\\temp";
	
    static public void main(String args[]) {
        CXYGen cxy = new CXYGen();
        cxy.genClasses();
    }
    
    private boolean isConst(int val) {
        return (val == C);
    }
    
    private String constName(int val) {
        return ConstNames[val];
    }
    
    private void genClasses() {
        try {
            FileOutputStream fos = new FileOutputStream("D:\\temp\\adds.txt");
            PrintWriter pw = new PrintWriter(fos);
            for (int r = 0; r < 3; r++) {
                for (int g = 0; g < 3; g++) {
                    for (int b = 0; b < 3; b++) {
                        String cname = computeClassName(r, g, b);
                        generateCXYClass(cname, r, g, b);
                        printAddsEntry(pw, cname);
                    }
                }
            }
            pw.close();
            fos.close();
        } catch (Exception e) {
            System.out.println("CXYGen::genClasses: Caught " + e);
        }
    }
    
    private void printAddsEntry(PrintWriter pw, String cname) {
        String clit = "\"" + cname + "\"";
        pw.println("        addGeneClass(" + clit + ", true);");
    }
    
    private String computeClassName(int r, int g, int b) {
        byte[] cxychars = new byte[3];
        cxychars[0] = CXY[r];
        cxychars[1] = CXY[g];
        cxychars[2] = CXY[b];
        return new String(cxychars);
    }
    
    public void generateCXYClass(String cname, int r, int g, int b) {
        try {
            File fname = new File(dir, cname + ".java");
            System.out.println("Generating " + cname + " in " + fname);
            FileOutputStream fos = new FileOutputStream(fname);
            PrintWriter pw = new PrintWriter(fos, true);
            printHeader(pw, cname);
            printClass(pw, cname, r, g, b);
            pw.close();
            fos.close();
        } catch (Exception e) {
            System.out.println("CXYGen::generateCXYClass: Caught " + e
                                + " for " + cname);
        }
    }
    
    private void printHeader(PrintWriter pw, String cname) {
        pw.println("/********");
        pw.println(" " + cname + ": Terminal class");
        pw.println(" Copyright (c) 1999 by Harley Davis");
        pw.println("*********/");
        pw.println();
        pw.println("package imogene.genepool;");
        pw.println("import imogene.*;");
        pw.println();
    }
    
    private void printClass(PrintWriter pw, String cname, int r, int g, int b) {
        pw.print("public final class ");
        pw.print(cname);
        pw.println(" extends imogene.TerminalGenome {");
        printConstDecls(pw, r, g, b);
        printCtor(pw, cname, r, g, b);
        printEval(pw, r, g, b);
        printCopyFrom(pw, cname, r, g, b);
        printToString(pw, cname, r, g, b);
        pw.println("}");
    }
    
    private void printConstDecls(PrintWriter pw, int r, int g, int b) {
        pw.println();
        if (isConst(r)) printConst(pw, R);
        if (isConst(g)) printConst(pw, G);
        if (isConst(b)) printConst(pw, B);
    }
    
    private void printConst(PrintWriter pw, int rgb) {
        pw.print("    private int ");
        pw.print(constName(rgb));
        pw.println(";");
    }
    
    private void printCtor(PrintWriter pw, String cname, int r, int g, int b) {
        pw.println();
        
        pw.print("    public ");
        pw.print(cname);
        pw.println("() {");
        
        if (isConst(r)) printConstInit(pw, constName(R));
        if (isConst(g)) printConstInit(pw, constName(G));
        if (isConst(b)) printConstInit(pw, constName(B));
        
        pw.println("    }");    
    }
    
    private void printConstInit(PrintWriter pw, String constName) {
        pw.print("        ");
        pw.print(constName);
        pw.println(" = (int)(Math.random() * Population.MAXRES);");
    }
    
    private void printEval(PrintWriter pw, int r, int g, int b) {
        pw.println();
        pw.println("    public void eval(int result[], int x, int y) {");
        int[] vals = new int[3];
        vals[0] = r; vals[1] = g; vals[2] = b;
        for (int i = 0; i < 3; i++) {
            int val = vals[i];
            String vname = chooseVarName(val, i);
            pw.print("        result[");
            pw.print(i);
            pw.print("] = ");
            pw.print(vname);
            pw.println(";");
        }
        pw.println("    }");
    }
    
    private String chooseVarName(int val, int index) {
        switch (val) {
            case C: return constName(index);
            case X: return "x";
            case Y: return "y";
        }
        return "***ERROR***";
    }
    
    private void printCopyFrom(PrintWriter pw, String cname, int r, int g, int b) {
        if (isConst(r) || isConst(g) || isConst(b)) {
            pw.println();
            pw.println("    public void copyFrom(Genome oldGene) {");
            
            pw.print("        ");
            pw.print(cname);
            pw.print(" og = (");
            pw.print(cname);
            pw.println(")oldGene;");
            
            if (isConst(r)) printConstCopy(pw, constName(R));
            if (isConst(g)) printConstCopy(pw, constName(G));
            if (isConst(b)) printConstCopy(pw, constName(B));
            
            pw.println("    }");
        }
    }
    
    private void printConstCopy(PrintWriter pw, String constName) {
        pw.print("        ");
        pw.print(constName);
        pw.print(" = og.");
        pw.print(constName);
        pw.println(";");
    }
    
    private void printToString(PrintWriter pw, String cname, int r, int g, int b) {
        pw.println();
        pw.println("    public String toString() {");
        
        pw.print("        return \"#<");
        pw.print(cname);
        pw.print('"');
        
        if (isConst(r)) printToStringElt(pw, constName(R));
        if (isConst(g)) printToStringElt(pw, constName(G));
        if (isConst(b)) printToStringElt(pw, constName(B));
        
        pw.println(" + \">\";");
        pw.println("    }");
    }
    
    private void printToStringElt(PrintWriter pw, String constName) {
        pw.print(" + \" \" + ");
        pw.print(constName);
    }

}

