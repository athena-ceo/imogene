/********
 XXC: Terminal class
 Copyright (c) 1999 by Harley Davis
*********/

package imogene.genepool;
import imogene.*;

public final class XXC extends imogene.TerminalGenome {

    private int _bk;

    public XXC() {
        _bk = (int)(Math.random() * Population.MAXRES);
    }

    public void eval(int result[], int x, int y) {
        result[0] = x;
        result[1] = x;
        result[2] = _bk;
    }

    public void copyFrom(Genome oldGene) {
        XXC og = (XXC)oldGene;
        _bk = og._bk;
    }

    public String toString() {
        return "#<XXC" + " " + _bk + ">";
    }
}
